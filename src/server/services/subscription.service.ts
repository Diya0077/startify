import crypto from "node:crypto";
import { Types } from "mongoose";
import { getPlanDefinition, type BillingInterval, type PlanId } from "@/lib/constants/plans";
import { formatMoney } from "@/lib/money";
import { connectDB } from "@/server/db/mongoose";
import { PurchaseInvoiceEmail } from "@/server/emails/PurchaseInvoiceEmail";
import { renderEmailTemplate } from "@/server/integrations/mailer";
import { generateServerSubscriptionInvoicePdfBuffer } from "@/server/pdf/subscription-invoice-pdf";
import {
  getRazorpayClient,
  isRazorpayConfigured,
  isRazorpayTestMode,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "@/server/integrations/razorpay";
import {
  Business,
  Payment,
  Subscription,
  SubscriptionTransaction,
  WebhookEvent,
} from "@/server/models";
import { sha256 } from "@/server/security/crypto";
import { AppError } from "@/server/security/http";
import { recordAuditLog } from "./audit.service";
import { getBusinessEntitlements, getWorkspaceUsageSnapshot } from "./entitlement.service";
import { postLedgerEntry } from "./ledger.service";
import {
  applyTransferStatusTransition,
  finalizeCapturedMarketplacePayment,
  processFinancialRefund,
  recordOrUpdateDispute,
  updateCreatorPayoutAccountStatus,
} from "./marketplace-finance.service";
import { sendTransactionalEmail } from "./notification.service";

const SUBSCRIPTION_GRACE_PERIOD_DAYS = 7;

const PLAN_TIER_ORDER: Record<PlanId, number> = {
  FREE: 0,
  STARTER: 1,
  GROWTH: 2,
  SCALE: 3,
  ENTERPRISE: 4,
};

function getConfiguredRazorpayPlanId(planId: PlanId, interval: BillingInterval): string | undefined {
  if (interval === "MONTHLY") {
    if (planId === "STARTER") return process.env.RAZORPAY_PLAN_STARTER_MONTHLY;
    if (planId === "GROWTH") return process.env.RAZORPAY_PLAN_GROWTH_MONTHLY;
    if (planId === "SCALE") return process.env.RAZORPAY_PLAN_SCALE_MONTHLY;
  } else {
    if (planId === "STARTER") return process.env.RAZORPAY_PLAN_STARTER_YEARLY;
    if (planId === "GROWTH") return process.env.RAZORPAY_PLAN_GROWTH_YEARLY;
    if (planId === "SCALE") return process.env.RAZORPAY_PLAN_SCALE_YEARLY;
  }
  return undefined;
}

function generateSubscriptionInvoiceNumber(): string {
  const ym = new Date().toISOString().slice(0, 7).replace("-", "");
  return `STFY-SUB-${ym}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function getSubscriptionOverview(businessId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const [subscription, entitlementsResolved, usage, recentPayments, transactions] = await Promise.all([
    Subscription.findOne({ businessId: bId }).lean(),
    getBusinessEntitlements(businessId),
    getWorkspaceUsageSnapshot(businessId),
    Payment.find({ businessId: bId, flow: "SAAS_SUBSCRIPTION" })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
    SubscriptionTransaction.find({ businessId: bId }).sort({ createdAt: -1 }).limit(30).lean(),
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
          failedPaymentCount: 0,
          cancelAtPeriodEnd: false,
        },
    entitlements: entitlementsResolved.entitlements,
    usage,
    payments: recentPayments.map((p) => ({ ...p, id: p._id.toString() })),
    transactions: transactions.map((t) => ({ ...t, id: t._id.toString() })),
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
  const bId = new Types.ObjectId(params.businessId);
  const existingSub = await Subscription.findOne({ businessId: bId }).lean();
  const txType =
    existingSub && existingSub.planId !== "FREE"
      ? PLAN_TIER_ORDER[params.planId] >= PLAN_TIER_ORDER[existingSub.planId]
        ? "UPGRADE"
        : "DOWNGRADE"
      : "PURCHASE";

  if (razorpayPlanId) {
    const rpSub = await client.subscriptions.create({
      plan_id: razorpayPlanId,
      total_count: params.billingInterval === "YEARLY" ? 5 : 60,
      customer_notify: 1,
      notes: {
        flow: "SAAS_SUBSCRIPTION",
        businessId: params.businessId,
        planId: params.planId,
        billingInterval: params.billingInterval,
      },
    });

    const sub = await Subscription.findOneAndUpdate(
      { businessId: bId },
      {
        $set: {
          razorpaySubscriptionId: rpSub.id,
          razorpayPlanId,
          pendingPlanId: params.planId,
          pendingBillingInterval: params.billingInterval,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    await SubscriptionTransaction.create({
      businessId: bId,
      subscriptionId: sub._id,
      planId: params.planId,
      billingInterval: params.billingInterval,
      type: txType,
      status: "INITIATED",
      amountMinor,
      currency: "INR",
      invoiceNumber: generateSubscriptionInvoiceNumber(),
      idempotencyKey: `sub-init-${rpSub.id}-${Date.now()}`,
      razorpaySubscriptionId: rpSub.id,
    });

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

  const sub = await Subscription.findOneAndUpdate(
    { businessId: bId },
    {
      $set: {
        lastOrderId: order.id,
        pendingPlanId: params.planId,
        pendingBillingInterval: params.billingInterval,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await SubscriptionTransaction.create({
    businessId: bId,
    subscriptionId: sub._id,
    planId: params.planId,
    billingInterval: params.billingInterval,
    type: txType,
    status: "INITIATED",
    amountMinor,
    currency: "INR",
    invoiceNumber: generateSubscriptionInvoiceNumber(),
    idempotencyKey: `sub-ord-${order.id}`,
    razorpayOrderId: order.id,
  });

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

  return activateOrRenewSubscription({
    businessId: params.businessId,
    actorId: params.actorId,
    userEmail: params.userEmail,
    planId: params.planId,
    billingInterval: params.billingInterval,
    paymentId: params.razorpay_payment_id,
    orderId: params.razorpay_order_id,
    razorpaySubscriptionId: params.razorpay_subscription_id,
    type: "PURCHASE",
  });
}

export async function activateOrRenewSubscription(params: {
  businessId: string;
  actorId?: string;
  userEmail?: string;
  planId: PlanId;
  billingInterval: BillingInterval;
  paymentId: string;
  orderId?: string;
  razorpaySubscriptionId?: string;
  type?: "PURCHASE" | "RENEWAL" | "UPGRADE" | "DOWNGRADE";
  periodStart?: Date;
  periodEnd?: Date;
}) {
  await connectDB();
  const plan = getPlanDefinition(params.planId);
  const amountMinor =
    (params.billingInterval === "YEARLY" ? plan.yearlyPriceMinor : plan.monthlyPriceMinor) ?? 0;

  const now = params.periodStart ?? new Date();
  const periodDays = params.billingInterval === "YEARLY" ? 365 : 30;
  const periodEnd =
    params.periodEnd ?? new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);
  const bId = new Types.ObjectId(params.businessId);

  const existingSub = await Subscription.findOne({ businessId: bId }).lean();
  const resolvedType =
    params.type ??
    (existingSub && existingSub.planId !== "FREE" && existingSub.planId !== params.planId
      ? PLAN_TIER_ORDER[params.planId] >= PLAN_TIER_ORDER[existingSub.planId]
        ? "UPGRADE"
        : "DOWNGRADE"
      : existingSub && existingSub.planId === params.planId && existingSub.lastPaymentId
        ? "RENEWAL"
        : "PURCHASE");

  const sub = await Subscription.findOneAndUpdate(
    { businessId: bId },
    {
      $set: {
        planId: params.planId,
        billingInterval: params.billingInterval,
        status: "ACTIVE",
        lastPaymentId: params.paymentId,
        ...(params.orderId ? { lastOrderId: params.orderId } : {}),
        ...(params.razorpaySubscriptionId
          ? { razorpaySubscriptionId: params.razorpaySubscriptionId }
          : {}),
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        nextBillingAt: periodEnd,
        gracePeriodEndsAt: undefined,
        failedPaymentCount: 0,
        lastFailureReason: undefined,
        pendingPlanId: undefined,
        pendingBillingInterval: undefined,
        cancelAtPeriodEnd: false,
        cancelledAt: undefined,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await Payment.findOneAndUpdate(
    { razorpayPaymentId: params.paymentId },
    {
      $setOnInsert: {
        businessId: bId,
        subscriptionId: sub._id,
        flow: "SAAS_SUBSCRIPTION",
        amountMinor: Math.max(1, amountMinor),
        currency: "INR",
        method: "RAZORPAY",
        status: "CAPTURED",
        razorpayOrderId: params.orderId,
        razorpayPaymentId: params.paymentId,
        razorpaySubscriptionId: params.razorpaySubscriptionId,
        razorpaySignatureVerified: true,
        paidAt: now,
        recordedBy:
          params.actorId && Types.ObjectId.isValid(params.actorId)
            ? new Types.ObjectId(params.actorId)
            : undefined,
      },
    },
    { upsert: true }
  );

  // Record SubscriptionTransaction idempotently
  const txDoc = await SubscriptionTransaction.findOneAndUpdate(
    { idempotencyKey: `sub-pay-${params.paymentId}` },
    {
      $setOnInsert: {
        businessId: bId,
        subscriptionId: sub._id,
        planId: params.planId,
        billingInterval: params.billingInterval,
        type: resolvedType,
        status: "CAPTURED",
        amountMinor,
        currency: "INR",
        invoiceNumber: generateSubscriptionInvoiceNumber(),
        idempotencyKey: `sub-pay-${params.paymentId}`,
        razorpayOrderId: params.orderId,
        razorpayPaymentId: params.paymentId,
        razorpaySubscriptionId: params.razorpaySubscriptionId,
        periodStart: now,
        periodEnd,
        paidAt: now,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  if (amountMinor > 0) {
    await postLedgerEntry({
      businessId: params.businessId,
      actorId: params.actorId,
      category: "SAAS_SUBSCRIPTION",
      direction: "CREDIT",
      accountType: "PLATFORM_SAAS",
      amountMinor,
      currency: "INR",
      referenceType: "Subscription",
      referenceId: sub._id.toString(),
      idempotencyKey: `ledger-saas-${params.paymentId}`,
      description: `Startify SaaS ${plan.name} (${params.billingInterval}) - ${resolvedType}`,
      metadata: { paymentId: params.paymentId, planId: params.planId },
    });
  }

  if (params.userEmail) {
    let invoiceAttachment: { filename: string; content: Buffer; contentType: string } | undefined;
    let displayInvoiceNo = params.paymentId;
    if (txDoc?._id) {
      displayInvoiceNo = txDoc.invoiceNumber || params.paymentId;
      try {
        const invoicePayload = await getSubscriptionInvoiceDetails(
          params.businessId,
          txDoc._id.toString()
        );
        const pdfBuffer = generateServerSubscriptionInvoicePdfBuffer(invoicePayload);
        invoiceAttachment = {
          filename: `Startify-Invoice-${displayInvoiceNo}.pdf`,
          content: pdfBuffer,
          contentType: "application/pdf",
        };
      } catch {
        // Proceed cleanly without attachment if PDF rendering fails
      }
    }

    const baseSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
      /\/$/,
      ""
    );
    const subscriptionPortalUrl = `${baseSiteUrl}/dashboard/settings?tab=billing`;

    const html = await renderEmailTemplate(
      PurchaseInvoiceEmail({
        customerName: params.userEmail.split("@")[0],
        businessName: "Startify Technologies",
        invoiceNumber: displayInvoiceNo,
        statusLabel: `${plan.name} Plan Activated`,
        items: [
          {
            name: `Startify ${plan.name} (${params.billingInterval})`,
            quantity: 1,
            totalFormatted: formatMoney(amountMinor, "INR"),
          },
        ],
        subtotalFormatted: formatMoney(amountMinor, "INR"),
        taxFormatted: "Included (18% GST)",
        totalFormatted: formatMoney(amountMinor, "INR"),
        paidFormatted: formatMoney(amountMinor, "INR"),
        balanceFormatted: "₹0",
        noteText:
          "Your Startify-branded GST invoice PDF is attached to this email. You can also preview, print, or download your subscription invoices anytime from Dashboard -> Settings -> Billing & Subscription.",
        actionLabel: "View Invoice in Dashboard -> Subscription",
        actionUrl: subscriptionPortalUrl,
        supportEmail:
          process.env.ADMIN_CONTACT_EMAIL || process.env.GMAIL_USER || "support@startify.in",
      })
    );
    await sendTransactionalEmail({
      businessId: params.businessId,
      to: params.userEmail,
      type: "SUBSCRIPTION_ACTIVATED",
      subject: `Startify ${plan.name} Plan Invoice (${displayInvoiceNo})`,
      html,
      attachments: invoiceAttachment ? [invoiceAttachment] : undefined,
      idempotencyKey: `sub-activated-${params.paymentId}`,
    });
  }

  return { subscription: sub.toObject() };
}

export async function recordSubscriptionPaymentFailure(params: {
  businessId?: string;
  razorpaySubscriptionId?: string;
  paymentId?: string;
  orderId?: string;
  amountMinor?: number;
  reason: string;
}) {
  await connectDB();
  const sub = params.razorpaySubscriptionId
    ? await Subscription.findOne({ razorpaySubscriptionId: params.razorpaySubscriptionId })
    : params.businessId && Types.ObjectId.isValid(params.businessId)
      ? await Subscription.findOne({ businessId: new Types.ObjectId(params.businessId) })
      : null;

  if (!sub) return null;

  const now = new Date();
  const graceEnd = new Date(now.getTime() + SUBSCRIPTION_GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000);
  sub.status = "PAST_DUE";
  sub.failedPaymentCount = (sub.failedPaymentCount || 0) + 1;
  sub.lastFailedAt = now;
  sub.lastFailureReason = params.reason.slice(0, 400);
  if (!sub.gracePeriodEndsAt || sub.gracePeriodEndsAt < now) {
    sub.gracePeriodEndsAt = graceEnd;
  }
  await sub.save();

  const planDef = getPlanDefinition(sub.planId);
  const amountMinor =
    params.amountMinor ??
    (sub.billingInterval === "YEARLY" ? planDef.yearlyPriceMinor : planDef.monthlyPriceMinor) ??
    0;

  if (params.paymentId) {
    await Payment.findOneAndUpdate(
      { razorpayPaymentId: params.paymentId },
      {
        $setOnInsert: {
          businessId: sub.businessId,
          subscriptionId: sub._id,
          flow: "SAAS_SUBSCRIPTION",
          amountMinor: Math.max(1, amountMinor),
          currency: "INR",
          method: "RAZORPAY",
          status: "FAILED",
          razorpayOrderId: params.orderId,
          razorpayPaymentId: params.paymentId,
          razorpaySubscriptionId: sub.razorpaySubscriptionId,
          razorpaySignatureVerified: false,
          notes: params.reason,
        },
      },
      { upsert: true }
    );
  }

  await SubscriptionTransaction.findOneAndUpdate(
    { idempotencyKey: `sub-fail-${params.paymentId || `${sub._id.toString()}-${now.toISOString().slice(0, 13)}`}` },
    {
      $setOnInsert: {
        businessId: sub.businessId,
        subscriptionId: sub._id,
        planId: sub.planId,
        billingInterval: sub.billingInterval,
        type: "RENEWAL",
        status: "FAILED",
        amountMinor,
        currency: "INR",
        invoiceNumber: generateSubscriptionInvoiceNumber(),
        idempotencyKey: `sub-fail-${params.paymentId || `${sub._id.toString()}-${now.toISOString().slice(0, 13)}`}`,
        razorpayOrderId: params.orderId,
        razorpayPaymentId: params.paymentId,
        razorpaySubscriptionId: sub.razorpaySubscriptionId,
        failureReason: params.reason.slice(0, 400),
      },
    },
    { upsert: true }
  );

  await recordAuditLog({
    businessId: sub.businessId.toString(),
    action: "SUBSCRIPTION_PAYMENT_FAILED",
    resourceType: "Subscription",
    resourceId: sub._id.toString(),
    status: "FAILURE",
    metadata: { reason: params.reason, gracePeriodEndsAt: sub.gracePeriodEndsAt },
  });

  return sub.toObject();
}

export async function changeSubscriptionPlan(params: {
  businessId: string;
  actorId: string;
  targetPlanId: PlanId;
  billingInterval: BillingInterval;
}) {
  await connectDB();
  const bId = new Types.ObjectId(params.businessId);
  const current = await Subscription.findOne({ businessId: bId });

  if (params.targetPlanId === "FREE") {
    if (!current || current.planId === "FREE") {
      throw new AppError("ALREADY_ON_FREE", "Workspace is already on the Free plan.", 400);
    }
    if (current.razorpaySubscriptionId && isRazorpayConfigured()) {
      try {
        const client = getRazorpayClient();
        await client.subscriptions.cancel(current.razorpaySubscriptionId, true);
      } catch {
        // resilient in test mode
      }
    }
    current.pendingPlanId = "FREE";
    current.cancelAtPeriodEnd = true;
    current.cancelledAt = new Date();
    await current.save();

    await recordAuditLog({
      businessId: params.businessId,
      actorId: params.actorId,
      action: "SUBSCRIPTION_DOWNGRADE_SCHEDULED",
      resourceType: "Subscription",
      resourceId: current._id.toString(),
      metadata: { targetPlanId: "FREE" },
    });

    return {
      mode: "scheduled_downgrade" as const,
      subscription: current.toObject(),
    };
  }

  // Paid plan change -> initiate checkout
  const business = await Business.findById(bId).select("name email").lean();
  const checkout = await createSubscriptionCheckout({
    businessId: params.businessId,
    businessName: business?.name || "Workspace",
    email: business?.email,
    planId: params.targetPlanId,
    billingInterval: params.billingInterval,
  });

  return {
    mode: "checkout" as const,
    checkout,
  };
}

export async function getSubscriptionInvoiceDetails(businessId: string, transactionId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  if (!Types.ObjectId.isValid(transactionId)) {
    throw new AppError("INVALID_ID", "Invalid subscription transaction ID.", 400);
  }
  const [tx, business] = await Promise.all([
    SubscriptionTransaction.findOne({
      _id: new Types.ObjectId(transactionId),
      businessId: bId,
    }).lean(),
    Business.findById(bId).lean(),
  ]);

  if (!tx) {
    throw new AppError("NOT_FOUND", "Subscription invoice not found.", 404);
  }

  const plan = getPlanDefinition(tx.planId);
  const taxableMinor = Math.round((tx.amountMinor * 100) / 118);
  const taxTotalMinor = tx.amountMinor - taxableMinor;
  const cgstMinor = Math.floor(taxTotalMinor / 2);
  const sgstMinor = taxTotalMinor - cgstMinor;

  return {
    invoiceNumber: tx.invoiceNumber,
    status: tx.status === "CAPTURED" ? "PAID" : tx.status,
    currency: tx.currency || "INR",
    gstType: "INTRA_STATE" as const,
    issueDate: (tx.paidAt || tx.createdAt).toISOString(),
    dueDate: (tx.paidAt || tx.createdAt).toISOString(),
    businessSnapshot: {
      name: "Startify Technologies",
      legalName: "Startify SaaS Platform",
      email: process.env.ADMIN_CONTACT_EMAIL || "support@startify.in",
    },
    customerSnapshot: {
      name: business?.taxInformation?.legalName || business?.name || "Startify Customer",
      email: business?.email,
      phone: business?.phone,
      gstin: business?.taxInformation?.gstin,
      address: business?.address,
    },
    items: [
      {
        name: `Startify ${plan.name} Plan (${tx.billingInterval})`,
        quantity: 1,
        unitPriceMinor: taxableMinor,
        taxRateBps: 1800,
        taxAmountMinor: taxTotalMinor,
        totalMinor: tx.amountMinor,
      },
    ],
    subtotalMinor: taxableMinor,
    discountMinor: 0,
    taxTotalMinor,
    cgstMinor,
    sgstMinor,
    igstMinor: 0,
    totalMinor: tx.amountMinor,
    amountPaidMinor: tx.status === "CAPTURED" ? tx.amountMinor : 0,
    balanceDueMinor: tx.status === "CAPTURED" ? 0 : tx.amountMinor,
    notes: `Razorpay Payment Ref: ${tx.razorpayPaymentId || tx.razorpayOrderId || tx.idempotencyKey}`,
  };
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
          error_description?: string;
          notes?: Record<string, string>;
        };
      };
      refund?: {
        entity?: {
          id?: string;
          payment_id?: string;
          amount?: number;
          notes?: Record<string, string>;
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
      transfer?: {
        entity?: {
          id: string;
          status?: string;
          settlement_status?: string;
          recipient_settlement_id?: string;
          error?: { description?: string; reason?: string };
        };
      };
      dispute?: {
        entity?: {
          id: string;
          payment_id: string;
          amount: number;
          status?: string;
          reason_code?: string;
          reason_description?: string;
        };
      };
      account?: {
        entity?: {
          id: string;
          status?: string;
          reference_id?: string;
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
  const transferEntity = payload.payload?.transfer?.entity;
  const disputeEntity = payload.payload?.dispute?.entity;
  const accountEntity = payload.payload?.account?.entity;

  // 1. Transfer & Route Account events
  if (transferEntity?.id && eventType.startsWith("transfer.")) {
    let targetStatus: "PROCESSED" | "SETTLED" | "FAILED" | "REVERSED" = "PROCESSED";
    if (eventType === "transfer.settled" || transferEntity.settlement_status === "settled") {
      targetStatus = "SETTLED";
    } else if (eventType === "transfer.failed" || transferEntity.status === "failed") {
      targetStatus = "FAILED";
    } else if (eventType === "transfer.reversed" || transferEntity.status === "reversed") {
      targetStatus = "REVERSED";
    }
    await applyTransferStatusTransition({
      providerTransferId: transferEntity.id,
      targetStatus,
      settlementId: transferEntity.recipient_settlement_id,
      failureReason: transferEntity.error?.description || transferEntity.error?.reason,
    });
  } else if (accountEntity?.id && eventType.startsWith("account.")) {
    const bizIdMatch = accountEntity.reference_id?.replace("startify_biz_", "");
    const statusMap: Record<string, "ACTIVE" | "UNDER_REVIEW" | "RESTRICTED" | "REJECTED"> = {
      "account.activated": "ACTIVE",
      "account.under_review": "UNDER_REVIEW",
      "account.suspended": "RESTRICTED",
      "account.rejected": "REJECTED",
    };
    const nextStatus = statusMap[eventType];
    if (nextStatus && bizIdMatch && Types.ObjectId.isValid(bizIdMatch)) {
      await updateCreatorPayoutAccountStatus({
        businessId: bizIdMatch,
        status: nextStatus,
        providerMetadata: { accountId: accountEntity.id, rawStatus: accountEntity.status },
      }).catch(() => null);
    }
  } else if (disputeEntity?.id && eventType.startsWith("payment.dispute.")) {
    const statusMap: Record<string, "OPEN" | "UNDER_REVIEW" | "WON" | "LOST" | "CLOSED"> = {
      "payment.dispute.created": "OPEN",
      "payment.dispute.under_review": "UNDER_REVIEW",
      "payment.dispute.won": "WON",
      "payment.dispute.lost": "LOST",
      "payment.dispute.closed": "CLOSED",
    };
    await recordOrUpdateDispute({
      providerDisputeId: disputeEntity.id,
      sourcePaymentId: disputeEntity.payment_id,
      amountMinor: disputeEntity.amount,
      status: statusMap[eventType] ?? "OPEN",
      reasonCode: disputeEntity.reason_code,
      reasonDescription: disputeEntity.reason_description,
    });
  } else if (payEntity?.notes?.flow === "LMS_COURSE_PURCHASE") {
    if (eventType === "payment.captured" && payEntity.order_id && payEntity.id) {
      await finalizeCapturedMarketplacePayment({
        providerOrderId: payEntity.order_id,
        providerPaymentId: payEntity.id,
        signatureVerified: true,
      });
    }
  } else if (eventType === "refund.processed") {
    const paymentId = refundEntity?.payment_id || payEntity?.id;
    if (paymentId) {
      const { MarketplacePayment, CoursePurchase } = await import("@/server/models");
      const mkt = await MarketplacePayment.findOne({ providerPaymentId: paymentId }).lean();
      const cp = !mkt ? await CoursePurchase.findOne({ razorpayPaymentId: paymentId }).lean() : null;
      const targetBizId = mkt?.businessId.toString() || cp?.businessId.toString();

      if (targetBizId) {
        await processFinancialRefund({
          category: "LMS_MARKETPLACE",
          businessId: targetBizId,
          sourcePaymentId: paymentId,
          amountMinor: refundEntity?.amount,
          reason: "Razorpay refund.processed webhook",
          actorId: "system_webhook",
          idempotencyKey: `wh-refund-${refundEntity?.id || paymentId}`,
          providerRefundId: refundEntity?.id,
        });
      }
    }
  } else if (subEntity?.id) {
    const subscription = await Subscription.findOne({ razorpaySubscriptionId: subEntity.id });
    if (subscription) {
      if (eventType === "subscription.activated" || eventType === "subscription.charged") {
        const targetPlan = (subEntity.notes?.planId as PlanId | undefined) ?? subscription.pendingPlanId ?? subscription.planId;
        const targetInterval =
          (subEntity.notes?.billingInterval as BillingInterval | undefined) ??
          subscription.pendingBillingInterval ??
          subscription.billingInterval;

        if (payEntity?.id) {
          await activateOrRenewSubscription({
            businessId: subscription.businessId.toString(),
            planId: targetPlan,
            billingInterval: targetInterval,
            paymentId: payEntity.id,
            razorpaySubscriptionId: subEntity.id,
            type: eventType === "subscription.charged" ? "RENEWAL" : "PURCHASE",
            periodStart: subEntity.current_start
              ? new Date(subEntity.current_start * 1000)
              : undefined,
            periodEnd: subEntity.current_end
              ? new Date(subEntity.current_end * 1000)
              : undefined,
          });
        } else {
          subscription.status = "ACTIVE";
          if (subEntity.current_start) {
            subscription.currentPeriodStart = new Date(subEntity.current_start * 1000);
          }
          if (subEntity.current_end) {
            subscription.currentPeriodEnd = new Date(subEntity.current_end * 1000);
            subscription.nextBillingAt = subscription.currentPeriodEnd;
          }
          await subscription.save();
        }
      } else if (eventType === "subscription.pending") {
        await recordSubscriptionPaymentFailure({
          razorpaySubscriptionId: subEntity.id,
          paymentId: payEntity?.id,
          reason: "Subscription renewal payment pending/failed; grace period active.",
        });
      } else if (eventType === "subscription.cancelled" || eventType === "subscription.halted") {
        subscription.status = eventType === "subscription.cancelled" ? "CANCELLED" : "HALTED";
        subscription.cancelledAt = subscription.cancelledAt ?? new Date();
        await subscription.save();
      }
    }
  } else if (payEntity?.id && eventType === "payment.failed") {
    if (payEntity.notes?.flow === "SAAS_SUBSCRIPTION" && payEntity.notes.businessId) {
      await recordSubscriptionPaymentFailure({
        businessId: payEntity.notes.businessId,
        paymentId: payEntity.id,
        orderId: payEntity.order_id,
        amountMinor: payEntity.amount,
        reason: payEntity.error_description || "Razorpay payment failed",
      });
    }
  } else if (payEntity?.id && eventType === "payment.captured") {
    const businessId = payEntity.notes?.businessId;
    const planId = payEntity.notes?.planId as PlanId | undefined;
    const billingInterval = (payEntity.notes?.billingInterval as BillingInterval | undefined) ?? "MONTHLY";
    if (businessId && Types.ObjectId.isValid(businessId) && planId) {
      await activateOrRenewSubscription({
        businessId,
        planId,
        billingInterval,
        paymentId: payEntity.id,
        orderId: payEntity.order_id,
      });
    }
  }

  try {
    await WebhookEvent.create({
      provider: eventType.startsWith("transfer.") || eventType.startsWith("account.")
        ? "RAZORPAY_ROUTE"
        : "RAZORPAY",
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
