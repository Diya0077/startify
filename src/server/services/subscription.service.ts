import { Types } from "mongoose";
import { getPlanDefinition, type BillingInterval, type PlanId } from "@/lib/constants/plans";
import { formatMoney } from "@/lib/money";
import { connectDB } from "@/server/db/mongoose";
import { PurchaseInvoiceEmail } from "@/server/emails/PurchaseInvoiceEmail";
import { renderEmailTemplate } from "@/server/integrations/mailer";
import {
  getRazorpayClient,
  isRazorpayConfigured,
  isRazorpayTestMode,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "@/server/integrations/razorpay";
import { Payment, Subscription, WebhookEvent } from "@/server/models";
import { sha256 } from "@/server/security/crypto";
import { AppError } from "@/server/security/http";
import { recordAuditLog } from "./audit.service";
import { getBusinessEntitlements, getWorkspaceUsageSnapshot } from "./entitlement.service";
import { processLmsRazorpayWebhookEvent } from "./lms.service";
import { sendTransactionalEmail } from "./notification.service";

function getConfiguredRazorpayPlanId(planId: PlanId, interval: BillingInterval): string | undefined {
  if (interval === "MONTHLY") {
    if (planId === "STARTER") return process.env.RAZORPAY_PLAN_STARTER_MONTHLY;
    if (planId === "GROWTH") return process.env.RAZORPAY_PLAN_GROWTH_MONTHLY;
    if (planId === "SCALE") return process.env.RAZORPAY_PLAN_SCALE_MONTHLY;
  }
  return undefined;
}

export async function getSubscriptionOverview(businessId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const [subscription, entitlementsResolved, usage, recentPayments] = await Promise.all([
    Subscription.findOne({ businessId: bId }).lean(),
    getBusinessEntitlements(businessId),
    getWorkspaceUsageSnapshot(businessId),
    Payment.find({ businessId: bId, flow: "SAAS_SUBSCRIPTION" })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean(),
  ]);

  return {
    configured: isRazorpayConfigured(),
    testMode: isRazorpayTestMode(),
    subscription: subscription
      ? { ...subscription, id: subscription._id.toString() }
      : {
          planId: "FREE" as PlanId,
          billingInterval: "MONTHLY" as BillingInterval,
          status: "ACTIVE",
          cancelAtPeriodEnd: false,
        },
    entitlements: entitlementsResolved.entitlements,
    usage,
    payments: recentPayments.map((p) => ({ ...p, id: p._id.toString() })),
  };
}

export async function createSubscriptionCheckout(params: {
  businessId: string;
  businessName: string;
  email?: string;
  planId: PlanId;
  billingInterval: BillingInterval;
}) {
  await connectDB();
  const plan = getPlanDefinition(params.planId);
  const amountMinor =
    params.billingInterval === "YEARLY" ? plan.yearlyPriceMinor : plan.monthlyPriceMinor;

  if (amountMinor === null || amountMinor <= 0) {
    throw new AppError("INVALID_PLAN", "Selected plan requires custom enterprise billing.", 400);
  }

  if (!isRazorpayConfigured()) {
    throw new AppError(
      "RAZORPAY_NOT_CONFIGURED",
      "Razorpay test credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured in environment variables.",
      503
    );
  }

  const client = getRazorpayClient();
  const razorpayPlanId = getConfiguredRazorpayPlanId(params.planId, params.billingInterval);

  if (razorpayPlanId) {
    const rpSub = await client.subscriptions.create({
      plan_id: razorpayPlanId,
      total_count: params.billingInterval === "YEARLY" ? 5 : 60,
      customer_notify: 1,
      notes: {
        businessId: params.businessId,
        planId: params.planId,
        billingInterval: params.billingInterval,
      },
    });

    await Subscription.findOneAndUpdate(
      { businessId: new Types.ObjectId(params.businessId) },
      {
        $set: {
          razorpaySubscriptionId: rpSub.id,
          razorpayPlanId,
        },
      },
      { upsert: true }
    );

    return {
      mode: "subscription" as const,
      keyId: process.env.RAZORPAY_KEY_ID!,
      subscriptionId: rpSub.id,
      amountMinor,
      currency: "INR",
      planName: `Startify ${plan.name} (${params.billingInterval.toLowerCase()})`,
    };
  }

  // Fallback to Razorpay Order checkout when recurring Plan IDs aren't mapped yet
  const order = await client.orders.create({
    amount: amountMinor,
    currency: "INR",
    receipt: `sub_${params.businessId.slice(-8)}_${Date.now()}`,
    notes: {
      businessId: params.businessId,
      planId: params.planId,
      billingInterval: params.billingInterval,
      flow: "SAAS_SUBSCRIPTION",
    },
  });

  await Subscription.findOneAndUpdate(
    { businessId: new Types.ObjectId(params.businessId) },
    { $set: { lastOrderId: order.id } },
    { upsert: true }
  );

  return {
    mode: "order" as const,
    keyId: process.env.RAZORPAY_KEY_ID!,
    orderId: order.id,
    amountMinor,
    currency: "INR",
    planName: `Startify ${plan.name} (${params.billingInterval.toLowerCase()})`,
  };
}

export async function verifyAndActivateSubscription(params: {
  businessId: string;
  actorId: string;
  userEmail?: string;
  planId: PlanId;
  billingInterval: BillingInterval;
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_subscription_id?: string;
  razorpay_signature: string;
}) {
  await connectDB();

  const isValid = verifyRazorpayCheckoutSignature({
    paymentId: params.razorpay_payment_id,
    orderId: params.razorpay_order_id,
    subscriptionId: params.razorpay_subscription_id,
    signature: params.razorpay_signature,
  });

  if (!isValid) {
    await recordAuditLog({
      businessId: params.businessId,
      actorId: params.actorId,
      action: "SUBSCRIPTION_SIGNATURE_FAILED",
      resourceType: "Subscription",
      status: "FAILURE",
    });
    throw new AppError("INVALID_SIGNATURE", "Payment signature verification failed.", 400);
  }

  const plan = getPlanDefinition(params.planId);
  const amountMinor =
    (params.billingInterval === "YEARLY" ? plan.yearlyPriceMinor : plan.monthlyPriceMinor) ?? 0;

  const now = new Date();
  const periodDays = params.billingInterval === "YEARLY" ? 365 : 30;
  const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);
  const bId = new Types.ObjectId(params.businessId);

  const sub = await Subscription.findOneAndUpdate(
    { businessId: bId },
    {
      $set: {
        planId: params.planId,
        billingInterval: params.billingInterval,
        status: "ACTIVE",
        lastPaymentId: params.razorpay_payment_id,
        lastOrderId: params.razorpay_order_id,
        razorpaySubscriptionId: params.razorpay_subscription_id,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
        cancelledAt: undefined,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  // Idempotent payment recording keyed by unique razorpayPaymentId
  await Payment.findOneAndUpdate(
    { razorpayPaymentId: params.razorpay_payment_id },
    {
      $setOnInsert: {
        businessId: bId,
        subscriptionId: sub._id,
        flow: "SAAS_SUBSCRIPTION",
        amountMinor,
        currency: "INR",
        method: "RAZORPAY",
        status: "CAPTURED",
        razorpayOrderId: params.razorpay_order_id,
        razorpayPaymentId: params.razorpay_payment_id,
        razorpaySubscriptionId: params.razorpay_subscription_id,
        razorpaySignatureVerified: true,
        paidAt: now,
        recordedBy: Types.ObjectId.isValid(params.actorId)
          ? new Types.ObjectId(params.actorId)
          : undefined,
      },
    },
    { upsert: true }
  );

  if (params.userEmail) {
    const html = await renderEmailTemplate(
      PurchaseInvoiceEmail({
        customerName: params.userEmail.split("@")[0],
        businessName: "Startify SaaS",
        invoiceNumber: params.razorpay_payment_id,
        statusLabel: `${plan.name} Plan Activated`,
        items: [
          {
            name: `Startify ${plan.name} (${params.billingInterval})`,
            quantity: 1,
            totalFormatted: formatMoney(amountMinor, "INR"),
          },
        ],
        subtotalFormatted: formatMoney(amountMinor, "INR"),
        taxFormatted: "Included (GST)",
        totalFormatted: formatMoney(amountMinor, "INR"),
        paidFormatted: formatMoney(amountMinor, "INR"),
        balanceFormatted: "₹0",
        supportEmail: process.env.ADMIN_CONTACT_EMAIL || process.env.GMAIL_USER || "support@startify.in",
      })
    );
    await sendTransactionalEmail({
      businessId: params.businessId,
      to: params.userEmail,
      type: "SUBSCRIPTION_ACTIVATED",
      subject: `Startify ${plan.name} Plan Invoice & Confirmation`,
      html,
      idempotencyKey: `sub-activated-${params.razorpay_payment_id}`,
    });
  }

  return { subscription: sub.toObject() };
}

export async function cancelBusinessSubscription(businessId: string, actorId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const sub = await Subscription.findOne({ businessId: bId });
  if (!sub || sub.planId === "FREE") {
    throw new AppError("NO_ACTIVE_SUBSCRIPTION", "No paid subscription to cancel.", 400);
  }

  if (sub.razorpaySubscriptionId && isRazorpayConfigured()) {
    try {
      const client = getRazorpayClient();
      await client.subscriptions.cancel(sub.razorpaySubscriptionId, true);
    } catch {
      // Keep local cancellation resilient if external call fails in test mode
    }
  }

  sub.cancelAtPeriodEnd = true;
  sub.cancelledAt = new Date();
  await sub.save();

  await recordAuditLog({
    businessId,
    actorId,
    action: "SUBSCRIPTION_CANCEL_SCHEDULED",
    resourceType: "Subscription",
    resourceId: sub._id.toString(),
  });

  return { subscription: sub.toObject() };
}

export async function processRazorpayWebhook(params: {
  rawBody: string;
  signature: string | null;
  eventIdHeader: string | null;
}) {
  await connectDB();

  if (!verifyRazorpayWebhookSignature(params.rawBody, params.signature)) {
    throw new AppError("INVALID_WEBHOOK_SIGNATURE", "Invalid Razorpay webhook signature.", 400);
  }

  const payload = JSON.parse(params.rawBody) as {
    event: string;
    created_at?: number;
    payload?: {
      payment?: {
        entity?: {
          id: string;
          order_id?: string;
          amount?: number;
          currency?: string;
          notes?: Record<string, string>;
        };
      };
      refund?: {
        entity?: {
          id?: string;
          payment_id?: string;
        };
      };
      subscription?: {
        entity?: {
          id: string;
          status?: string;
          current_start?: number;
          current_end?: number;
          notes?: Record<string, string>;
        };
      };
    };
  };

  const payloadHash = sha256(params.rawBody);
  const eventId = params.eventIdHeader || `rp_${payload.event}_${payloadHash.slice(0, 24)}`;

  const existing = await WebhookEvent.findOne({ eventId }).select("_id").lean();
  if (existing) {
    return { duplicate: true, eventId };
  }

  const eventType = payload.event;
  const subEntity = payload.payload?.subscription?.entity;
  const payEntity = payload.payload?.payment?.entity;
  const refundEntity = payload.payload?.refund?.entity;

  if (payEntity?.notes?.flow === "LMS_COURSE_PURCHASE" || eventType === "refund.processed") {
    await processLmsRazorpayWebhookEvent({
      eventType,
      paymentId: payEntity?.id,
      orderId: payEntity?.order_id,
      refundPaymentId: refundEntity?.payment_id,
      notes: payEntity?.notes,
    });
  } else if (subEntity?.id) {
    const subscription = await Subscription.findOne({ razorpaySubscriptionId: subEntity.id });
    if (subscription) {
      if (eventType === "subscription.activated" || eventType === "subscription.charged") {
        subscription.status = "ACTIVE";
        if (subEntity.current_start) {
          subscription.currentPeriodStart = new Date(subEntity.current_start * 1000);
        }
        if (subEntity.current_end) {
          subscription.currentPeriodEnd = new Date(subEntity.current_end * 1000);
        }
        if (payEntity?.id) {
          subscription.lastPaymentId = payEntity.id;
        }
        await subscription.save();
      } else if (eventType === "subscription.cancelled" || eventType === "subscription.halted") {
        subscription.status = eventType === "subscription.cancelled" ? "CANCELLED" : "PAST_DUE";
        subscription.cancelledAt = subscription.cancelledAt ?? new Date();
        await subscription.save();
      }
    }
  } else if (payEntity?.id && eventType === "payment.captured") {
    const businessId = payEntity.notes?.businessId;
    const planId = payEntity.notes?.planId as PlanId | undefined;
    if (businessId && Types.ObjectId.isValid(businessId) && planId) {
      const bId = new Types.ObjectId(businessId);
      await Payment.findOneAndUpdate(
        { razorpayPaymentId: payEntity.id },
        {
          $setOnInsert: {
            businessId: bId,
            flow: "SAAS_SUBSCRIPTION",
            amountMinor: payEntity.amount ?? 0,
            currency: payEntity.currency ?? "INR",
            method: "RAZORPAY",
            status: "CAPTURED",
            razorpayOrderId: payEntity.order_id,
            razorpayPaymentId: payEntity.id,
            razorpaySignatureVerified: true,
            paidAt: new Date(),
          },
        },
        { upsert: true }
      );
    }
  }

  try {
    await WebhookEvent.create({
      provider: "RAZORPAY",
      eventId,
      eventType,
      payloadHash,
      status: "PROCESSED",
      processedAt: new Date(),
    });
  } catch {
    return { duplicate: true, eventId };
  }

  return { duplicate: false, eventId, eventType };
}
