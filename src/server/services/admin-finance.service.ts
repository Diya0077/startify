import { Types } from "mongoose";
import { getPlanDefinition, type BillingInterval, type PlanId } from "@/lib/constants/plans";
import { connectDB } from "@/server/db/mongoose";
import { getMarketplacePaymentProvider } from "@/server/integrations/marketplace-provider";
import {
  AdminAuditLog,
  Business,
  Course,
  CreatorEarning,
  CreatorPayout,
  CreatorPayoutAccount,
  CreatorProfile,
  DisputeRecord,
  MarketplaceOrder,
  MarketplacePayment,
  PlatformCommission,
  RefundRecord,
  Subscription,
  SubscriptionTransaction,
  TransferRecord,
  User,
} from "@/server/models";
import { AppError } from "@/server/security/http";
import {
  applyTransferStatusTransition,
  processFinancialRefund,
  reconcilePendingTransfers,
  recordOrUpdateDispute,
  updateCreatorPayoutAccountStatus,
} from "./marketplace-finance.service";

export async function getAdminFinanceControlCenter() {
  await connectDB();
  const provider = getMarketplacePaymentProvider();
  const capabilities = provider.getCapabilities();

  const [
    businesses,
    subscriptions,
    subTransactions,
    courses,
    creatorProfiles,
    payoutAccounts,
    marketplaceOrders,
    marketplacePayments,
    creatorEarnings,
    platformCommissions,
    creatorPayouts,
    transferRecords,
    refundRecords,
    disputeRecords,
    adminAuditLogs,
  ] = await Promise.all([
    Business.find({}).select("name slug ownerId industry createdAt").lean(),
    Subscription.find({}).lean(),
    SubscriptionTransaction.find({}).sort({ createdAt: -1 }).limit(200).lean(),
    Course.find({}).select("businessId title status priceMinor discountedPriceMinor").lean(),
    CreatorProfile.find({}).lean(),
    CreatorPayoutAccount.find({}).lean(),
    MarketplaceOrder.find({}).sort({ createdAt: -1 }).limit(200).lean(),
    MarketplacePayment.find({}).sort({ createdAt: -1 }).limit(200).lean(),
    CreatorEarning.find({}).lean(),
    PlatformCommission.find({}).lean(),
    CreatorPayout.find({}).sort({ createdAt: -1 }).limit(200).lean(),
    TransferRecord.find({}).sort({ createdAt: -1 }).limit(200).lean(),
    RefundRecord.find({}).sort({ createdAt: -1 }).limit(100).lean(),
    DisputeRecord.find({}).sort({ createdAt: -1 }).limit(100).lean(),
    AdminAuditLog.find({}).sort({ createdAt: -1 }).limit(100).lean(),
  ]);

  const ownerIds = Array.from(new Set(businesses.map((b) => b.ownerId.toString()))).map(
    (id) => new Types.ObjectId(id)
  );
  const owners = await User.find({ _id: { $in: ownerIds } }).select("name email").lean();
  const ownerMap = new Map(owners.map((u) => [u._id.toString(), u]));
  const bizMap = new Map(businesses.map((b) => [b._id.toString(), b]));

  // 1. SaaS Metrics
  const subByBiz = new Map(subscriptions.map((s) => [s.businessId.toString(), s]));
  let activeSubscriptionsCount = 0;
  let freeWorkspacesCount = 0;
  let paidWorkspacesCount = 0;
  let mrrMinor = 0;
  let cancellationsCount = 0;
  const planDistributionMap = new Map<PlanId, number>([
    ["FREE", 0],
    ["STARTER", 0],
    ["GROWTH", 0],
    ["SCALE", 0],
    ["ENTERPRISE", 0],
  ]);

  for (const biz of businesses) {
    const sub = subByBiz.get(biz._id.toString());
    const planId: PlanId = sub?.planId ?? "FREE";
    planDistributionMap.set(planId, (planDistributionMap.get(planId) ?? 0) + 1);

    const isActiveLike =
      !sub || sub.status === "ACTIVE" || sub.status === "TRIALING" || sub.status === "PAST_DUE";

    if (planId === "FREE" || !isActiveLike) {
      freeWorkspacesCount += 1;
    } else {
      paidWorkspacesCount += 1;
      activeSubscriptionsCount += 1;
      const planDef = getPlanDefinition(planId);
      if (sub?.billingInterval === "YEARLY" && planDef.yearlyPriceMinor) {
        mrrMinor += Math.round(planDef.yearlyPriceMinor / 12);
      } else if (planDef.monthlyPriceMinor) {
        mrrMinor += planDef.monthlyPriceMinor;
      }
    }

    if (sub && (sub.status === "CANCELLED" || sub.cancelAtPeriodEnd)) {
      cancellationsCount += 1;
    }
  }

  const arrMinor = mrrMinor * 12;
  const saasUpgradesCount = subTransactions.filter((t) => t.type === "UPGRADE" && t.status === "CAPTURED").length;
  const saasFailedPaymentsCount = subTransactions.filter((t) => t.status === "FAILED").length;
  const saasTotalCapturedMinor = subTransactions
    .filter((t) => t.status === "CAPTURED")
    .reduce((s, t) => s + t.amountMinor, 0);

  // Revenue over time (last 6 months, separated SaaS vs Startify Commission vs Creator GMV)
  const monthlySeriesMap = new Map<
    string,
    { month: string; saasRevenueMinor: number; marketplaceGmvMinor: number; platformCommissionMinor: number }
  >();
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setUTCMonth(d.getUTCMonth() - i);
    const key = d.toISOString().slice(0, 7);
    monthlySeriesMap.set(key, {
      month: key,
      saasRevenueMinor: 0,
      marketplaceGmvMinor: 0,
      platformCommissionMinor: 0,
    });
  }

  for (const tx of subTransactions) {
    if (tx.status !== "CAPTURED") continue;
    const key = new Date(tx.paidAt || tx.createdAt).toISOString().slice(0, 7);
    const bucket = monthlySeriesMap.get(key);
    if (bucket) bucket.saasRevenueMinor += tx.amountMinor;
  }

  for (const pay of marketplacePayments) {
    if (pay.status !== "CAPTURED") continue;
    const key = new Date(pay.capturedAt || pay.createdAt).toISOString().slice(0, 7);
    const bucket = monthlySeriesMap.get(key);
    if (bucket) {
      bucket.marketplaceGmvMinor += pay.grossAmountMinor;
      bucket.platformCommissionMinor += pay.platformCommissionMinor;
    }
  }

  // 2. Course Marketplace Metrics (Creator earnings NEVER counted as Startify revenue)
  const capturedMarketplace = marketplacePayments.filter(
    (p) =>
      p.status === "CAPTURED" ||
      p.status === "REFUNDED" ||
      p.status === "PARTIALLY_REFUNDED" ||
      p.status === "DISPUTED"
  );
  const totalCourseGmvMinor = capturedMarketplace.reduce((s, p) => s + p.grossAmountMinor, 0);
  const courseTransactionsCount = marketplacePayments.length;
  const failedMarketplaceCount = marketplacePayments.filter((p) => p.status === "FAILED").length;

  const totalCreatorEarningsMinor = creatorEarnings
    .filter((e) => e.status !== "REVERSED")
    .reduce((s, e) => s + e.creatorShareMinor, 0);

  const totalStartifyCommissionMinor = platformCommissions
    .filter((c) => c.status === "RECOGNIZED")
    .reduce((s, c) => s + c.commissionMinor, 0);

  const pendingCreatorPayoutsMinor =
    creatorEarnings
      .filter((e) => e.status === "PENDING" || e.status === "ELIGIBLE" || e.status === "PAYOUT_PROCESSING")
      .reduce((s, e) => s + e.creatorShareMinor, 0) +
    creatorEarnings
      .filter((e) => e.status === "NEGATIVE_ADJUSTMENT")
      .reduce((s, e) => s + e.creatorShareMinor, 0);

  const settledCreatorPayoutsMinor = creatorPayouts
    .filter((p) => p.status === "SETTLED")
    .reduce((s, p) => s + p.amountMinor, 0);

  const marketplaceRefunds = refundRecords.filter((r) => r.category === "LMS_MARKETPLACE");
  const marketplaceDisputes = disputeRecords.filter((d) => d.category === "LMS_MARKETPLACE");

  // 3. Creator Management rows
  const profileMap = new Map(creatorProfiles.map((p) => [p.businessId.toString(), p]));
  const payoutAcctMap = new Map(payoutAccounts.map((a) => [a.businessId.toString(), a]));
  const creatorBizIds = Array.from(
    new Set([
      ...courses.map((c) => c.businessId.toString()),
      ...creatorProfiles.map((p) => p.businessId.toString()),
      ...marketplaceOrders.map((o) => o.businessId.toString()),
    ])
  );

  const creators = creatorBizIds.map((bizId) => {
    const biz = bizMap.get(bizId);
    const owner = biz ? ownerMap.get(biz.ownerId.toString()) : undefined;
    const prof = profileMap.get(bizId);
    const acct = payoutAcctMap.get(bizId);
    const bizCourses = courses.filter((c) => c.businessId.toString() === bizId);
    const bizOrders = marketplaceOrders.filter(
      (o) => o.businessId.toString() === bizId && o.status === "PAID"
    );
    const bizEarnings = creatorEarnings.filter((e) => e.businessId.toString() === bizId);
    const bizPayouts = creatorPayouts.filter((p) => p.businessId.toString() === bizId);
    const bizDisputes = marketplaceDisputes.filter((d) => d.businessId.toString() === bizId);

    return {
      businessId: bizId,
      businessName: biz?.name || "Business",
      slug: biz?.slug || "",
      ownerName: owner?.name || "Owner",
      ownerEmail: owner?.email || "",
      totalCourses: bizCourses.length,
      publishedCourses: bizCourses.filter((c) => c.status === "PUBLISHED").length,
      courseSalesCount: bizOrders.length,
      grossSalesMinor: bizOrders.reduce((s, o) => s + o.grossAmountMinor, 0),
      creatorEarningsMinor: bizEarnings
        .filter((e) => e.status !== "REVERSED")
        .reduce((s, e) => s + e.creatorShareMinor, 0),
      settledPayoutsMinor: bizPayouts
        .filter((p) => p.status === "SETTLED")
        .reduce((s, p) => s + p.amountMinor, 0),
      failedPayoutsCount: bizPayouts.filter((p) => p.status === "FAILED").length,
      openDisputesCount: bizDisputes.filter((d) => d.status === "OPEN" || d.status === "UNDER_REVIEW").length,
      marketplaceSellingEnabled: prof ? prof.marketplaceSellingEnabled : true,
      marketplaceSuspendedReason: prof?.marketplaceSuspendedReason,
      payoutAccount: acct
        ? {
            status: acct.status,
            provider: acct.provider,
            linkedAccountId: acct.linkedAccountId,
            maskedAccountNumber: acct.maskedAccountNumber,
            bankName: acct.bankName,
            ifscPrefix: acct.ifscPrefix,
            isTestMode: acct.isTestMode,
            lastVerifiedAt: acct.lastVerifiedAt,
          }
        : { status: "NOT_CONNECTED" as const, provider: "RAZORPAY_ROUTE", isTestMode: capabilities.testMode },
    };
  });

  // 4. Subscription Management rows
  const subscriptionRows = businesses.map((biz) => {
    const id = biz._id.toString();
    const sub = subByBiz.get(id);
    const owner = ownerMap.get(biz.ownerId.toString());
    const txCount = subTransactions.filter((t) => t.businessId.toString() === id).length;
    return {
      businessId: id,
      businessName: biz.name,
      ownerEmail: owner?.email || "",
      planId: sub?.planId ?? "FREE",
      billingInterval: sub?.billingInterval ?? "MONTHLY",
      status: sub?.status ?? "ACTIVE",
      currentPeriodEnd: sub?.currentPeriodEnd,
      nextBillingAt: sub?.nextBillingAt,
      gracePeriodEndsAt: sub?.gracePeriodEndsAt,
      failedPaymentCount: sub?.failedPaymentCount ?? 0,
      cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false,
      transactionCount: txCount,
    };
  });

  return {
    capabilities,
    saas: {
      activeSubscriptionsCount,
      freeWorkspacesCount,
      paidWorkspacesCount,
      mrrMinor,
      arrMinor,
      totalCapturedRevenueMinor: saasTotalCapturedMinor,
      upgradesCount: saasUpgradesCount,
      cancellationsCount,
      failedPaymentsCount: saasFailedPaymentsCount,
      planDistribution: Array.from(planDistributionMap.entries()).map(([planId, count]) => ({
        planId,
        count,
      })),
      recentTransactions: subTransactions.slice(0, 50).map((t) => ({
        ...t,
        id: t._id.toString(),
        businessName: bizMap.get(t.businessId.toString())?.name || "Workspace",
      })),
    },
    marketplace: {
      totalCourseGmvMinor,
      courseTransactionsCount,
      totalCreatorEarningsMinor,
      totalStartifyCommissionMinor,
      pendingCreatorPayoutsMinor: Math.max(0, pendingCreatorPayoutsMinor),
      settledCreatorPayoutsMinor,
      refundsCount: marketplaceRefunds.length,
      refundsMinor: marketplaceRefunds.reduce((s, r) => s + r.amountMinor, 0),
      disputesCount: marketplaceDisputes.length,
      disputesMinor: marketplaceDisputes.reduce((s, d) => s + d.amountMinor, 0),
      failedTransactionsCount: failedMarketplaceCount,
      recentPayments: marketplacePayments.slice(0, 50).map((p) => ({
        ...p,
        id: p._id.toString(),
        businessName: bizMap.get(p.businessId.toString())?.name || "Creator",
      })),
    },
    revenueOverTime: Array.from(monthlySeriesMap.values()),
    creators,
    subscriptions: subscriptionRows,
    payouts: creatorPayouts.slice(0, 60).map((p) => ({
      ...p,
      id: p._id.toString(),
      businessName: bizMap.get(p.businessId.toString())?.name || "Creator",
    })),
    transfers: transferRecords.slice(0, 60).map((t) => ({
      ...t,
      id: t._id.toString(),
      businessName: bizMap.get(t.businessId.toString())?.name || "Creator",
    })),
    refunds: refundRecords.slice(0, 60).map((r) => ({
      ...r,
      id: r._id.toString(),
      businessName: bizMap.get(r.businessId.toString())?.name || "Workspace",
    })),
    disputes: disputeRecords.slice(0, 60).map((d) => ({
      ...d,
      id: d._id.toString(),
      businessName: bizMap.get(d.businessId.toString())?.name || "Workspace",
    })),
    auditLogs: adminAuditLogs.map((a) => ({ ...a, id: a._id.toString() })),
  };
}

export async function adminToggleCreatorSelling(params: {
  actorId: string;
  actorEmail: string;
  businessId: string;
  enabled: boolean;
  reason: string;
  ipAddress?: string;
}) {
  await connectDB();
  const bId = new Types.ObjectId(params.businessId);
  const existing = await CreatorProfile.findOne({ businessId: bId }).lean();
  const biz = await Business.findById(bId).select("ownerId").lean();
  if (!biz) throw new AppError("NOT_FOUND", "Business not found.", 404);

  const updated = await CreatorProfile.findOneAndUpdate(
    { businessId: bId },
    {
      $set: {
        ownerUserId: biz.ownerId,
        marketplaceSellingEnabled: params.enabled,
        marketplaceSuspendedReason: params.enabled ? undefined : params.reason,
        suspendedAt: params.enabled ? undefined : new Date(),
        suspendedBy: params.enabled ? undefined : new Types.ObjectId(params.actorId),
      },
    },
    { upsert: true, returnDocument: "after" }
  ).lean();

  await AdminAuditLog.create({
    actorId: new Types.ObjectId(params.actorId),
    actorEmail: params.actorEmail,
    category: "CREATOR_MODERATION",
    action: params.enabled ? "CREATOR_SELLING_RESTORED" : "CREATOR_SELLING_SUSPENDED",
    targetBusinessId: bId,
    resourceType: "CreatorProfile",
    resourceId: updated._id.toString(),
    reason: params.reason,
    beforeState: { marketplaceSellingEnabled: existing?.marketplaceSellingEnabled ?? true },
    afterState: { marketplaceSellingEnabled: params.enabled },
    ipAddress: params.ipAddress,
  });

  return { ...updated, id: updated._id.toString() };
}

export async function adminAdjustSubscription(params: {
  actorId: string;
  actorEmail: string;
  businessId: string;
  planId: PlanId;
  billingInterval: BillingInterval;
  status: "ACTIVE" | "TRIALING" | "PAST_DUE" | "CANCELLED" | "HALTED";
  extendDays?: number;
  reason: string;
  ipAddress?: string;
}) {
  await connectDB();
  const bId = new Types.ObjectId(params.businessId);
  const before = await Subscription.findOne({ businessId: bId }).lean();

  const now = new Date();
  const periodEnd = params.extendDays
    ? new Date(
        Math.max(now.getTime(), before?.currentPeriodEnd ? new Date(before.currentPeriodEnd).getTime() : now.getTime()) +
          params.extendDays * 24 * 60 * 60 * 1000
      )
    : before?.currentPeriodEnd ?? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const updated = await Subscription.findOneAndUpdate(
    { businessId: bId },
    {
      $set: {
        planId: params.planId,
        billingInterval: params.billingInterval,
        status: params.status,
        currentPeriodEnd: periodEnd,
        nextBillingAt: periodEnd,
        ...(params.status === "ACTIVE" ? { gracePeriodEndsAt: undefined, failedPaymentCount: 0 } : {}),
      },
    },
    { upsert: true, returnDocument: "after" }
  ).lean();

  await SubscriptionTransaction.create({
    businessId: bId,
    subscriptionId: updated._id,
    planId: params.planId,
    billingInterval: params.billingInterval,
    type: "MANUAL_ADJUSTMENT",
    status: "CAPTURED",
    amountMinor: 0,
    currency: "INR",
    invoiceNumber: `STFY-ADJ-${Date.now().toString(36).toUpperCase()}`,
    idempotencyKey: `adj-${params.businessId}-${Date.now()}`,
    paidAt: now,
  });

  await AdminAuditLog.create({
    actorId: new Types.ObjectId(params.actorId),
    actorEmail: params.actorEmail,
    category: "SUBSCRIPTION",
    action: "SUBSCRIPTION_MANUAL_ADJUSTMENT",
    targetBusinessId: bId,
    resourceType: "Subscription",
    resourceId: updated._id.toString(),
    reason: params.reason,
    beforeState: before
      ? { planId: before.planId, status: before.status, currentPeriodEnd: before.currentPeriodEnd }
      : undefined,
    afterState: { planId: params.planId, status: params.status, currentPeriodEnd: periodEnd },
    ipAddress: params.ipAddress,
  });

  return { ...updated, id: updated._id.toString() };
}

export async function adminPerformFinanceAction(params: {
  actorId: string;
  actorEmail: string;
  ipAddress?: string;
  body:
    | {
        action: "toggle_creator_selling";
        businessId: string;
        enabled: boolean;
        reason: string;
      }
    | {
        action: "adjust_subscription";
        businessId: string;
        planId: PlanId;
        billingInterval: BillingInterval;
        status: "ACTIVE" | "TRIALING" | "PAST_DUE" | "CANCELLED" | "HALTED";
        extendDays?: number;
        reason: string;
      }
    | {
        action: "update_payout_account_status";
        businessId: string;
        status: "ACTIVE" | "KYC_PENDING" | "UNDER_REVIEW" | "REJECTED" | "RESTRICTED";
        reason: string;
      }
    | {
        action: "reconcile_transfers";
        businessId?: string;
        reason: string;
      }
    | {
        action: "transition_transfer_test";
        providerTransferId: string;
        targetStatus: "SETTLED" | "FAILED" | "REVERSED";
        reason: string;
      }
    | {
        action: "issue_refund";
        category: "SAAS_SUBSCRIPTION" | "LMS_MARKETPLACE" | "BUSINESS_PAYMENT";
        businessId: string;
        sourcePaymentId: string;
        amountMinor?: number;
        reason: string;
      }
    | {
        action: "resolve_dispute";
        providerDisputeId: string;
        sourcePaymentId: string;
        amountMinor: number;
        status: "UNDER_REVIEW" | "WON" | "LOST" | "CLOSED";
        reason: string;
      };
}) {
  const b = params.body;

  if (b.action === "toggle_creator_selling") {
    return adminToggleCreatorSelling({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      businessId: b.businessId,
      enabled: b.enabled,
      reason: b.reason,
      ipAddress: params.ipAddress,
    });
  }

  if (b.action === "adjust_subscription") {
    return adminAdjustSubscription({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      businessId: b.businessId,
      planId: b.planId,
      billingInterval: b.billingInterval,
      status: b.status,
      extendDays: b.extendDays,
      reason: b.reason,
      ipAddress: params.ipAddress,
    });
  }

  if (b.action === "update_payout_account_status") {
    const account = await updateCreatorPayoutAccountStatus({
      businessId: b.businessId,
      status: b.status,
      failureReason: b.status === "REJECTED" || b.status === "RESTRICTED" ? b.reason : undefined,
    });
    await AdminAuditLog.create({
      actorId: new Types.ObjectId(params.actorId),
      actorEmail: params.actorEmail,
      category: "PAYOUT",
      action: "PAYOUT_ACCOUNT_STATUS_UPDATED",
      targetBusinessId: new Types.ObjectId(b.businessId),
      resourceType: "CreatorPayoutAccount",
      resourceId: account.id,
      reason: b.reason,
      afterState: { status: b.status },
      ipAddress: params.ipAddress,
    });
    return account;
  }

  if (b.action === "reconcile_transfers") {
    const res = await reconcilePendingTransfers(b.businessId);
    await AdminAuditLog.create({
      actorId: new Types.ObjectId(params.actorId),
      actorEmail: params.actorEmail,
      category: "PAYOUT",
      action: "TRANSFERS_RECONCILED",
      resourceType: "TransferRecord",
      reason: b.reason,
      afterState: res,
      ipAddress: params.ipAddress,
    });
    return res;
  }

  if (b.action === "transition_transfer_test") {
    const res = await applyTransferStatusTransition({
      providerTransferId: b.providerTransferId,
      targetStatus: b.targetStatus,
      failureReason: b.targetStatus === "FAILED" || b.targetStatus === "REVERSED" ? b.reason : undefined,
      actorId: params.actorId,
    });
    await AdminAuditLog.create({
      actorId: new Types.ObjectId(params.actorId),
      actorEmail: params.actorEmail,
      category: "PAYOUT",
      action: `TRANSFER_${b.targetStatus}`,
      resourceType: "TransferRecord",
      resourceId: b.providerTransferId,
      reason: b.reason,
      ipAddress: params.ipAddress,
    });
    return res;
  }

  if (b.action === "issue_refund") {
    const res = await processFinancialRefund({
      category: b.category,
      businessId: b.businessId,
      sourcePaymentId: b.sourcePaymentId,
      amountMinor: b.amountMinor,
      reason: b.reason,
      actorId: params.actorId,
      idempotencyKey: `adm-refund-${b.sourcePaymentId}-${Date.now()}`,
    });
    await AdminAuditLog.create({
      actorId: new Types.ObjectId(params.actorId),
      actorEmail: params.actorEmail,
      category: "REFUND",
      action: "ADMIN_REFUND_ISSUED",
      targetBusinessId: new Types.ObjectId(b.businessId),
      resourceType: "RefundRecord",
      resourceId: res.refund.id,
      reason: b.reason,
      ipAddress: params.ipAddress,
    });
    return res;
  }

  const dispute = await recordOrUpdateDispute({
    providerDisputeId: b.providerDisputeId,
    sourcePaymentId: b.sourcePaymentId,
    amountMinor: b.amountMinor,
    status: b.status,
    actorId: params.actorId,
    resolutionNotes: b.reason,
  });
  await AdminAuditLog.create({
    actorId: new Types.ObjectId(params.actorId),
    actorEmail: params.actorEmail,
    category: "DISPUTE",
    action: `DISPUTE_${b.status}`,
    resourceType: "DisputeRecord",
    resourceId: b.providerDisputeId,
    reason: b.reason,
    ipAddress: params.ipAddress,
  });
  return dispute;
}
