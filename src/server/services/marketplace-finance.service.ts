import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import { getMarketplacePaymentProvider } from "@/server/integrations/marketplace-provider";
import {
  isRazorpayConfigured,
  isRazorpayTestMode,
  verifyRazorpayCheckoutSignature,
} from "@/server/integrations/razorpay";
import {
  Business,
  Course,
  CourseEnrollment,
  CourseProgress,
  CoursePurchase,
  CreatorAgreement,
  CreatorEarning,
  CreatorPayout,
  CreatorPayoutAccount,
  CreatorProfile,
  DisputeRecord,
  MarketplaceOrder,
  MarketplacePayment,
  Payment,
  PlatformCommission,
  RefundRecord,
  Subscription,
  SubscriptionTransaction,
  TransferRecord,
  WebsitePaymentTransaction,
  type ICreatorPayoutAccount,
} from "@/server/models";
import { maskAccountNumber } from "@/server/security/encryption";
import { AppError } from "@/server/security/http";
import { recordAuditLog } from "@/server/services/audit.service";
import { ensureInvoiceForCoursePurchase } from "@/server/services/billing.service";
import { syncLearnerToCustomer } from "@/server/services/crm.service";
import {
  computeMarketplaceSplitPaise,
  DEFAULT_CREATOR_SHARE_BPS,
  listBusinessLedgerEntries,
  postLedgerEntry,
} from "@/server/services/ledger.service";

export async function ensureCreatorProfileAndAgreement(businessId: string, ownerUserId?: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  let resolvedOwnerId = ownerUserId;
  if (!resolvedOwnerId) {
    const biz = await Business.findById(bId).select("ownerId").lean();
    if (!biz) throw new AppError("NOT_FOUND", "Business not found.", 404);
    resolvedOwnerId = biz.ownerId.toString();
  }
  const oId = new Types.ObjectId(resolvedOwnerId);

  let agreement = await CreatorAgreement.findOne({ businessId: bId, active: true })
    .sort({ version: -1 })
    .lean();

  if (!agreement) {
    const createdAgreement = await CreatorAgreement.create({
      businessId: bId,
      version: 1,
      creatorShareBps: DEFAULT_CREATOR_SHARE_BPS,
      platformCommissionBps: 10000 - DEFAULT_CREATOR_SHARE_BPS,
      effectiveFrom: new Date(),
      active: true,
      notes: "Standard Startify LMS Marketplace 80/20 Revenue Share",
    });
    agreement = createdAgreement.toObject();
  }

  let profile = await CreatorProfile.findOne({ businessId: bId }).lean();
  if (!profile) {
    const createdProfile = await CreatorProfile.create({
      businessId: bId,
      ownerUserId: oId,
      marketplaceSellingEnabled: true,
      defaultAgreementId: agreement._id,
    });
    profile = createdProfile.toObject();
  }

  return {
    profile: { ...profile, id: profile._id.toString() },
    agreement: { ...agreement, id: agreement._id.toString() },
  };
}

export async function getCreatorFinanceDashboard(businessId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const { profile, agreement } = await ensureCreatorProfileAndAgreement(businessId);
  const provider = getMarketplacePaymentProvider();
  const capabilities = provider.getCapabilities();

  const [
    payoutAccount,
    orders,
    earnings,
    payouts,
    transfers,
    refunds,
    disputes,
    ledgerEntries,
  ] = await Promise.all([
    CreatorPayoutAccount.findOne({ businessId: bId, provider: "RAZORPAY_ROUTE" }).lean(),
    MarketplaceOrder.find({ businessId: bId }).sort({ createdAt: -1 }).limit(50).lean(),
    CreatorEarning.find({ businessId: bId }).sort({ createdAt: -1 }).limit(100).lean(),
    CreatorPayout.find({ businessId: bId }).sort({ createdAt: -1 }).limit(50).lean(),
    TransferRecord.find({ businessId: bId }).sort({ createdAt: -1 }).limit(50).lean(),
    RefundRecord.find({ businessId: bId }).sort({ createdAt: -1 }).limit(50).lean(),
    DisputeRecord.find({ businessId: bId }).sort({ createdAt: -1 }).limit(50).lean(),
    listBusinessLedgerEntries({ businessId, limit: 50 }),
  ]);

  const paidOrders = orders.filter(
    (o) => o.status === "PAID" || o.status === "REFUNDED" || o.status === "PARTIALLY_REFUNDED" || o.status === "DISPUTED"
  );
  const grossCourseRevenueMinor = paidOrders.reduce((s, o) => s + o.grossAmountMinor, 0);
  const totalCourseSalesCount = paidOrders.length;

  const activeEarnings = earnings.filter((e) => e.status !== "REVERSED" && e.status !== "NEGATIVE_ADJUSTMENT");
  const creatorEarningsMinor = activeEarnings.reduce((s, e) => s + e.creatorShareMinor, 0);
  const startifyCommissionMinor = activeEarnings.reduce((s, e) => s + e.platformCommissionMinor, 0);

  const pendingEarningsMinor = earnings
    .filter((e) => e.status === "PENDING")
    .reduce((s, e) => s + e.creatorShareMinor, 0);
  const eligibleRawMinor = earnings
    .filter((e) => e.status === "ELIGIBLE")
    .reduce((s, e) => s + e.creatorShareMinor, 0);
  const negativeAdjustmentMinor = earnings
    .filter((e) => e.status === "NEGATIVE_ADJUSTMENT")
    .reduce((s, e) => s + e.creatorShareMinor, 0); // stored as negative or deducted
  const eligibleForPayoutMinor = Math.max(0, eligibleRawMinor + negativeAdjustmentMinor);

  const processingPayoutsMinor = payouts
    .filter((p) => p.status === "QUEUED" || p.status === "PROCESSING")
    .reduce((s, p) => s + p.amountMinor, 0);
  const settledPayoutsMinor = payouts
    .filter((p) => p.status === "SETTLED")
    .reduce((s, p) => s + p.amountMinor, 0);
  const failedPayoutsMinor = payouts
    .filter((p) => p.status === "FAILED")
    .reduce((s, p) => s + p.amountMinor, 0);

  const marketplaceRefunds = refunds.filter((r) => r.category === "LMS_MARKETPLACE");
  const refundedMinor = marketplaceRefunds.reduce((s, r) => s + r.amountMinor, 0);
  const marketplaceDisputes = disputes.filter((d) => d.category === "LMS_MARKETPLACE");
  const disputedMinor = marketplaceDisputes.reduce((s, d) => s + d.amountMinor, 0);

  return {
    capabilities,
    creatorProfile: profile,
    agreement,
    payoutAccount: payoutAccount
      ? {
          id: payoutAccount._id.toString(),
          provider: payoutAccount.provider,
          linkedAccountId: payoutAccount.linkedAccountId,
          status: payoutAccount.status,
          maskedAccountNumber: payoutAccount.maskedAccountNumber,
          ifscPrefix: payoutAccount.ifscPrefix,
          bankName: payoutAccount.bankName,
          beneficiaryNameMasked: payoutAccount.beneficiaryNameMasked,
          isTestMode: payoutAccount.isTestMode,
          lastVerifiedAt: payoutAccount.lastVerifiedAt,
          failureReason: payoutAccount.failureReason,
          onboardingUrl: payoutAccount.onboardingUrl,
        }
      : {
          provider: "RAZORPAY_ROUTE",
          status: "NOT_CONNECTED" as const,
          isTestMode: capabilities.testMode,
        },
    metrics: {
      totalCourseSalesCount,
      grossCourseRevenueMinor,
      creatorEarningsMinor,
      startifyCommissionMinor,
      pendingEarningsMinor,
      eligibleForPayoutMinor,
      negativeAdjustmentMinor,
      processingPayoutsMinor,
      settledPayoutsMinor,
      failedPayoutsMinor,
      refundedMinor,
      refundedCount: marketplaceRefunds.length,
      disputedMinor,
      disputedCount: marketplaceDisputes.length,
    },
    orders: orders.map((o) => ({ ...o, id: o._id.toString() })),
    earnings: earnings.map((e) => ({ ...e, id: e._id.toString() })),
    payouts: payouts.map((p) => ({ ...p, id: p._id.toString() })),
    transfers: transfers.map((t) => ({ ...t, id: t._id.toString() })),
    refunds: refunds.map((r) => ({ ...r, id: r._id.toString() })),
    disputes: disputes.map((d) => ({ ...d, id: d._id.toString() })),
    ledgerEntries,
  };
}

export async function initiateCreatorPayoutOnboarding(
  businessId: string,
  actorId: string,
  input: {
    legalBusinessName: string;
    businessType: string;
    contactName: string;
    email: string;
    phone: string;
    bankName?: string;
    accountNumberLast4OrRaw?: string;
    ifscCode?: string;
    pan?: string;
    gst?: string;
    street1?: string;
    city?: string;
    state?: string;
    postalCode?: string;
  }
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const business = await Business.findById(bId).select("name ownerId").lean();
  if (!business) throw new AppError("NOT_FOUND", "Business not found.", 404);

  await ensureCreatorProfileAndAgreement(businessId, business.ownerId.toString());
  const provider = getMarketplacePaymentProvider();

  const result = await provider.initiateLinkedAccountOnboarding({
    businessId,
    businessName: business.name,
    legalBusinessName: input.legalBusinessName,
    email: input.email,
    phone: input.phone,
    businessType: input.businessType,
    contactName: input.contactName,
    pan: input.pan,
    gst: input.gst,
    street1: input.street1,
    city: input.city,
    state: input.state,
    postalCode: input.postalCode,
  });

  // Never store full bank account numbers in application DB; store masked form only.
  const maskedAcct = input.accountNumberLast4OrRaw
    ? maskAccountNumber(input.accountNumberLast4OrRaw)
    : undefined;
  const ifscPrefix = input.ifscCode ? input.ifscCode.trim().toUpperCase().slice(0, 4) : undefined;
  const beneficiaryMasked = input.contactName
    ? `${input.contactName.slice(0, 2)}***${input.contactName.slice(-2)}`
    : undefined;

  const accountDoc = await CreatorPayoutAccount.findOneAndUpdate(
    { businessId: bId, provider: "RAZORPAY_ROUTE" },
    {
      $set: {
        ownerUserId: business.ownerId,
        linkedAccountId: result.linkedAccountId,
        status: result.status,
        onboardingUrl: result.onboardingUrl,
        ...(maskedAcct ? { maskedAccountNumber: maskedAcct } : {}),
        ...(ifscPrefix ? { ifscPrefix } : {}),
        ...(input.bankName ? { bankName: input.bankName.trim() } : {}),
        ...(beneficiaryMasked ? { beneficiaryNameMasked: beneficiaryMasked } : {}),
        businessType: input.businessType,
        isTestMode: result.isTestMode,
        lastVerifiedAt: result.status === "ACTIVE" ? new Date() : undefined,
        providerMetadata: result.providerMetadata,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await CreatorProfile.findOneAndUpdate(
    { businessId: bId },
    { $set: { activePayoutAccountId: accountDoc._id } }
  );

  await recordAuditLog({
    businessId,
    actorId,
    action: "CREATOR_PAYOUT_ONBOARDING_STARTED",
    resourceType: "CreatorPayoutAccount",
    resourceId: accountDoc._id.toString(),
    metadata: {
      provider: "RAZORPAY_ROUTE",
      linkedAccountId: result.linkedAccountId,
      status: result.status,
      isTestMode: result.isTestMode,
    },
  });

  return {
    id: accountDoc._id.toString(),
    provider: accountDoc.provider,
    linkedAccountId: accountDoc.linkedAccountId,
    status: accountDoc.status,
    maskedAccountNumber: accountDoc.maskedAccountNumber,
    bankName: accountDoc.bankName,
    ifscPrefix: accountDoc.ifscPrefix,
    isTestMode: accountDoc.isTestMode,
  };
}

export async function syncCreatorPayoutAccountStatus(businessId: string, actorId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const account = await CreatorPayoutAccount.findOne({
    businessId: bId,
    provider: "RAZORPAY_ROUTE",
  });
  if (!account || !account.linkedAccountId) {
    throw new AppError("NOT_CONNECTED", "No payout account onboarding found.", 404);
  }

  const provider = getMarketplacePaymentProvider();
  const res = await provider.fetchLinkedAccountStatus(account.linkedAccountId);
  account.status = res.status;
  account.providerMetadata = res.providerMetadata;
  if (res.status === "ACTIVE") {
    account.lastVerifiedAt = new Date();
  }
  await account.save();

  await recordAuditLog({
    businessId,
    actorId,
    action: "CREATOR_PAYOUT_STATUS_SYNCED",
    resourceType: "CreatorPayoutAccount",
    resourceId: account._id.toString(),
    metadata: { status: account.status },
  });

  return {
    id: account._id.toString(),
    status: account.status,
    lastVerifiedAt: account.lastVerifiedAt,
  };
}

export async function updateCreatorPayoutAccountStatus(params: {
  businessId: string;
  status: ICreatorPayoutAccount["status"];
  failureReason?: string;
  providerMetadata?: Record<string, unknown>;
}) {
  await connectDB();
  const bId = new Types.ObjectId(params.businessId);
  const account = await CreatorPayoutAccount.findOneAndUpdate(
    { businessId: bId, provider: "RAZORPAY_ROUTE" },
    {
      $set: {
        status: params.status,
        failureReason: params.failureReason,
        ...(params.status === "ACTIVE" ? { lastVerifiedAt: new Date(), failureReason: undefined } : {}),
        ...(params.providerMetadata ? { providerMetadata: params.providerMetadata } : {}),
      },
    },
    { returnDocument: "after" }
  ).lean();

  if (!account) {
    throw new AppError("NOT_FOUND", "Creator payout account not found.", 404);
  }
  return { ...account, id: account._id.toString() };
}

/**
 * LMS Marketplace Course Checkout (Student -> Startify Checkout -> Creator 80% + Startify 20%).
 */
export async function createMarketplaceCourseCheckoutOrder(params: {
  learnerUserId: string;
  courseId: string;
  idempotencyKey: string;
}) {
  await connectDB();
  if (!Types.ObjectId.isValid(params.courseId)) {
    throw new AppError("INVALID_ID", "Invalid course ID.", 400);
  }

  const course = await Course.findOne({
    _id: new Types.ObjectId(params.courseId),
    status: "PUBLISHED",
  }).lean();
  if (!course) {
    throw new AppError("NOT_FOUND", "Published course not found.", 404);
  }

  const businessId = course.businessId.toString();
  const { profile, agreement } = await ensureCreatorProfileAndAgreement(businessId);
  if (!profile.marketplaceSellingEnabled) {
    throw new AppError(
      "CREATOR_SELLING_SUSPENDED",
      "Marketplace enrollment is currently suspended for this creator.",
      403
    );
  }

  const amountMinor =
    typeof course.discountedPriceMinor === "number"
      ? course.discountedPriceMinor
      : course.priceMinor;

  const lId = new Types.ObjectId(params.learnerUserId);
  const activeEnrollment = await CourseEnrollment.findOne({
    courseId: course._id,
    learnerUserId: lId,
    status: { $in: ["ACTIVE", "COMPLETED"] },
  }).lean();
  if (activeEnrollment) {
    return { alreadyEnrolled: true, enrollmentId: activeEnrollment._id.toString() };
  }

  const existingOrder = await MarketplaceOrder.findOne({
    idempotencyKey: params.idempotencyKey,
  }).lean();
  if (existingOrder) {
    const existingPay = await MarketplacePayment.findOne({ orderId: existingOrder._id }).lean();
    if (existingPay?.providerOrderId) {
      return {
        keyId: process.env.RAZORPAY_KEY_ID || "",
        orderId: existingPay.providerOrderId,
        amountMinor: existingOrder.grossAmountMinor,
        currency: existingOrder.currency,
        marketplaceOrderId: existingOrder._id.toString(),
      };
    }
  }

  const split = computeMarketplaceSplitPaise(amountMinor, agreement.creatorShareBps);
  const payoutAccount = await CreatorPayoutAccount.findOne({
    businessId: course.businessId,
    provider: "RAZORPAY_ROUTE",
    status: "ACTIVE",
  }).lean();

  const provider = getMarketplacePaymentProvider();
  const rpOrder = await provider.createMarketplaceOrder({
    amountMinor: split.grossAmountMinor,
    currency: course.currency || "INR",
    receipt: `MKT-${course._id.toString().slice(-6)}-${Date.now().toString(36)}`,
    linkedAccountId: payoutAccount?.linkedAccountId,
    creatorShareMinor: split.creatorShareMinor,
    notes: {
      flow: "LMS_COURSE_PURCHASE",
      businessId,
      courseId: course._id.toString(),
      learnerUserId: params.learnerUserId,
    },
  });

  const order = await MarketplaceOrder.create({
    businessId: course.businessId,
    courseId: course._id,
    learnerUserId: lId,
    agreementId: agreement._id,
    grossAmountMinor: split.grossAmountMinor,
    creatorShareBps: split.creatorShareBps,
    platformCommissionBps: split.platformCommissionBps,
    creatorShareMinor: split.creatorShareMinor,
    platformCommissionMinor: split.platformCommissionMinor,
    currency: course.currency || "INR",
    idempotencyKey: params.idempotencyKey,
    status: "CREATED",
  });

  await MarketplacePayment.create({
    orderId: order._id,
    businessId: course.businessId,
    courseId: course._id,
    learnerUserId: lId,
    provider: rpOrder.provider,
    providerOrderId: rpOrder.providerOrderId,
    routeTransferAttached: rpOrder.routeTransferAttached,
    isTestMode: rpOrder.isTestMode,
    grossAmountMinor: split.grossAmountMinor,
    creatorShareMinor: split.creatorShareMinor,
    platformCommissionMinor: split.platformCommissionMinor,
    currency: course.currency || "INR",
    status: "INITIATED",
    signatureVerified: false,
    idempotencyKey: `pay-${params.idempotencyKey}`,
  });

  const purchase = await CoursePurchase.create({
    businessId: course.businessId,
    courseId: course._id,
    learnerUserId: lId,
    amountMinor: split.grossAmountMinor,
    platformFeeMinor: split.platformCommissionMinor,
    creatorEarningMinor: split.creatorShareMinor,
    commissionRatePct: Math.round(split.platformCommissionBps / 100),
    currency: course.currency || "INR",
    method: "RAZORPAY",
    razorpayOrderId: rpOrder.providerOrderId,
    idempotencyKey: params.idempotencyKey,
    status: "CREATED",
  });

  await CourseEnrollment.findOneAndUpdate(
    { courseId: course._id, learnerUserId: lId },
    {
      $set: {
        businessId: course.businessId,
        purchaseId: purchase._id,
        status: "PENDING",
        accessSource: "RAZORPAY",
      },
    },
    { upsert: true }
  );

  return {
    keyId: rpOrder.keyId,
    orderId: rpOrder.providerOrderId,
    amountMinor: split.grossAmountMinor,
    currency: course.currency || "INR",
    purchaseId: purchase._id.toString(),
    marketplaceOrderId: order._id.toString(),
    routeTransferAttached: rpOrder.routeTransferAttached,
  };
}

/**
 * Authoritatively settles marketplace capture, enrollment, CreatorEarning, PlatformCommission, and immutable Ledger entries.
 */
export async function finalizeCapturedMarketplacePayment(params: {
  providerOrderId: string;
  providerPaymentId: string;
  signatureVerified: boolean;
  learnerUserId?: string;
  courseId?: string;
}) {
  await connectDB();

  let mktPayment = await MarketplacePayment.findOne({ providerOrderId: params.providerOrderId });
  const purchase = await CoursePurchase.findOne({ razorpayOrderId: params.providerOrderId });

  if (!mktPayment && !purchase) {
    return null;
  }

  // Backfill MarketplaceOrder/MarketplacePayment if order came from legacy CoursePurchase record
  if (!mktPayment && purchase) {
    const split = computeMarketplaceSplitPaise(purchase.amountMinor, DEFAULT_CREATOR_SHARE_BPS);
    const { agreement } = await ensureCreatorProfileAndAgreement(purchase.businessId.toString());
    const order = await MarketplaceOrder.findOneAndUpdate(
      { idempotencyKey: `legacy-${purchase.idempotencyKey}` },
      {
        $setOnInsert: {
          businessId: purchase.businessId,
          courseId: purchase.courseId,
          learnerUserId: purchase.learnerUserId,
          agreementId: agreement._id,
          grossAmountMinor: split.grossAmountMinor,
          creatorShareBps: split.creatorShareBps,
          platformCommissionBps: split.platformCommissionBps,
          creatorShareMinor: split.creatorShareMinor,
          platformCommissionMinor: split.platformCommissionMinor,
          currency: purchase.currency || "INR",
          idempotencyKey: `legacy-${purchase.idempotencyKey}`,
          status: "CREATED",
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    mktPayment = await MarketplacePayment.findOneAndUpdate(
      { providerOrderId: params.providerOrderId },
      {
        $setOnInsert: {
          orderId: order._id,
          businessId: purchase.businessId,
          courseId: purchase.courseId,
          learnerUserId: purchase.learnerUserId,
          provider: "RAZORPAY",
          providerOrderId: params.providerOrderId,
          routeTransferAttached: false,
          isTestMode: isRazorpayTestMode(),
          grossAmountMinor: split.grossAmountMinor,
          creatorShareMinor: split.creatorShareMinor,
          platformCommissionMinor: split.platformCommissionMinor,
          currency: purchase.currency || "INR",
          status: "INITIATED",
          signatureVerified: params.signatureVerified,
          idempotencyKey: `legacy-pay-${purchase.idempotencyKey}`,
        },
      },
      { upsert: true, returnDocument: "after" }
    );
  }

  if (!mktPayment) return null;

  const now = new Date();
  const wasAlreadyCaptured = mktPayment.status === "CAPTURED";
  if (!wasAlreadyCaptured) {
    mktPayment.status = "CAPTURED";
    mktPayment.providerPaymentId = params.providerPaymentId;
    mktPayment.signatureVerified = mktPayment.signatureVerified || params.signatureVerified;
    mktPayment.capturedAt = now;
    await mktPayment.save();
  }

  await MarketplaceOrder.findByIdAndUpdate(mktPayment.orderId, { $set: { status: "PAID" } });

  if (purchase && purchase.status !== "PAID") {
    purchase.status = "PAID";
    purchase.razorpayPaymentId = params.providerPaymentId;
    purchase.paidAt = now;
    await purchase.save();
  }

  const enrollment = await CourseEnrollment.findOneAndUpdate(
    { courseId: mktPayment.courseId, learnerUserId: mktPayment.learnerUserId },
    {
      $set: {
        businessId: mktPayment.businessId,
        ...(purchase ? { purchaseId: purchase._id } : {}),
        status: "ACTIVE",
        accessSource: "RAZORPAY",
        enrolledAt: now,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await CourseProgress.findOneAndUpdate(
    { enrollmentId: enrollment._id },
    {
      $setOnInsert: {
        enrollmentId: enrollment._id,
        businessId: mktPayment.businessId,
        courseId: mktPayment.courseId,
        learnerUserId: mktPayment.learnerUserId,
        completedLessonIds: [],
        percentComplete: 0,
      },
    },
    { upsert: true }
  );

  // Record CreatorEarning & PlatformCommission idempotently
  await CreatorEarning.findOneAndUpdate(
    { paymentId: mktPayment._id },
    {
      $setOnInsert: {
        businessId: mktPayment.businessId,
        orderId: mktPayment.orderId,
        paymentId: mktPayment._id,
        courseId: mktPayment.courseId,
        grossAmountMinor: mktPayment.grossAmountMinor,
        creatorShareMinor: mktPayment.creatorShareMinor,
        platformCommissionMinor: mktPayment.platformCommissionMinor,
        currency: mktPayment.currency,
        status: "ELIGIBLE",
        availableAt: now,
      },
    },
    { upsert: true }
  );

  await PlatformCommission.findOneAndUpdate(
    { paymentId: mktPayment._id },
    {
      $setOnInsert: {
        businessId: mktPayment.businessId,
        orderId: mktPayment.orderId,
        paymentId: mktPayment._id,
        courseId: mktPayment.courseId,
        grossAmountMinor: mktPayment.grossAmountMinor,
        commissionMinor: mktPayment.platformCommissionMinor,
        commissionBps: 2000,
        currency: mktPayment.currency,
        status: "RECOGNIZED",
      },
    },
    { upsert: true }
  );

  const bizId = mktPayment.businessId.toString();
  const payRef = mktPayment._id.toString();

  if (mktPayment.grossAmountMinor > 0) {
    await postLedgerEntry({
      businessId: bizId,
      category: "LMS_MARKETPLACE",
      direction: "CREDIT",
      accountType: "MARKETPLACE_ESCROW",
      amountMinor: mktPayment.grossAmountMinor,
      currency: mktPayment.currency,
      referenceType: "MarketplacePayment",
      referenceId: payRef,
      idempotencyKey: `mkt-gross-${payRef}`,
      description: `Course purchase gross capture (${params.providerPaymentId})`,
      metadata: {
        courseId: mktPayment.courseId.toString(),
        providerPaymentId: params.providerPaymentId,
      },
    });
  }
  if (mktPayment.creatorShareMinor > 0) {
    await postLedgerEntry({
      businessId: bizId,
      category: "LMS_MARKETPLACE",
      direction: "CREDIT",
      accountType: "CREATOR_PAYABLE",
      amountMinor: mktPayment.creatorShareMinor,
      currency: mktPayment.currency,
      referenceType: "MarketplacePayment",
      referenceId: payRef,
      idempotencyKey: `mkt-creator-${payRef}`,
      description: `Creator 80% share credited (${params.providerPaymentId})`,
    });
  }
  if (mktPayment.platformCommissionMinor > 0) {
    await postLedgerEntry({
      businessId: bizId,
      category: "LMS_MARKETPLACE",
      direction: "CREDIT",
      accountType: "PLATFORM_COMMISSION",
      amountMinor: mktPayment.platformCommissionMinor,
      currency: mktPayment.currency,
      referenceType: "MarketplacePayment",
      referenceId: payRef,
      idempotencyKey: `mkt-commission-${payRef}`,
      description: `Startify 20% marketplace commission (${params.providerPaymentId})`,
    });
  }

  await syncLearnerToCustomer({
    businessId: bizId,
    learnerUserId: mktPayment.learnerUserId.toString(),
    addedSpentMinor: wasAlreadyCaptured ? 0 : mktPayment.grossAmountMinor,
  });

  if (purchase && mktPayment.grossAmountMinor > 0) {
    await ensureInvoiceForCoursePurchase({
      purchaseId: purchase._id.toString(),
      businessId: bizId,
      courseId: mktPayment.courseId.toString(),
      learnerUserId: mktPayment.learnerUserId.toString(),
      amountMinor: mktPayment.grossAmountMinor,
      currency: mktPayment.currency,
      paymentRef: params.providerPaymentId,
      paidAt: purchase.paidAt || now,
    }).catch(() => null);
  }

  return {
    enrollmentId: enrollment._id.toString(),
    status: enrollment.status,
    marketplacePaymentId: payRef,
  };
}

export async function verifyAndCaptureMarketplaceCoursePayment(
  learnerUserId: string,
  input: {
    courseId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }
) {
  await connectDB();
  const isValid = verifyRazorpayCheckoutSignature({
    orderId: input.razorpayOrderId,
    paymentId: input.razorpayPaymentId,
    signature: input.razorpaySignature,
  });

  if (!isValid) {
    await MarketplacePayment.findOneAndUpdate(
      { providerOrderId: input.razorpayOrderId },
      { $set: { status: "FAILED", failureReason: "Invalid payment signature." } }
    );
    await CoursePurchase.findOneAndUpdate(
      { razorpayOrderId: input.razorpayOrderId },
      { $set: { status: "FAILED" } }
    );
    throw new AppError("INVALID_SIGNATURE", "Payment signature verification failed.", 400);
  }

  const res = await finalizeCapturedMarketplacePayment({
    providerOrderId: input.razorpayOrderId,
    providerPaymentId: input.razorpayPaymentId,
    signatureVerified: true,
    learnerUserId,
    courseId: input.courseId,
  });

  if (!res) {
    throw new AppError("NOT_FOUND", "Course purchase order not found.", 404);
  }
  return res;
}

/**
 * Creator payout creation: NEVER marks as SETTLED on API submission!
 * Enforces Route capability checks and idempotency.
 */
export async function createCreatorPayout(params: {
  businessId: string;
  actorId: string;
  idempotencyKey: string;
}) {
  await connectDB();
  const bId = new Types.ObjectId(params.businessId);

  const existingPayout = await CreatorPayout.findOne({ idempotencyKey: params.idempotencyKey }).lean();
  if (existingPayout) {
    return { payout: { ...existingPayout, id: existingPayout._id.toString() }, duplicate: true };
  }

  const payoutAccount = await CreatorPayoutAccount.findOne({
    businessId: bId,
    provider: "RAZORPAY_ROUTE",
  });

  if (!payoutAccount || !payoutAccount.linkedAccountId) {
    throw new AppError("PAYOUT_ACCOUNT_REQUIRED", "Connect a payout account before requesting a payout.", 400);
  }

  if (payoutAccount.status !== "ACTIVE") {
    throw new AppError(
      "PAYOUT_ACCOUNT_NOT_ACTIVE",
      `Payout account status is ${payoutAccount.status}. Verification must be ACTIVE before payouts.`,
      400
    );
  }

  const provider = getMarketplacePaymentProvider();
  const caps = provider.getCapabilities();
  if (!caps.testMode && !caps.livePayoutsEnabled) {
    throw new AppError(
      "ROUTE_APPROVAL_REQUIRED",
      "Live marketplace payouts are disabled because Razorpay Route is not approved on this Startify account.",
      403
    );
  }

  const eligibleEarnings = await CreatorEarning.find({
    businessId: bId,
    status: "ELIGIBLE",
  }).sort({ createdAt: 1 });

  const negativeAdjustments = await CreatorEarning.find({
    businessId: bId,
    status: "NEGATIVE_ADJUSTMENT",
  });

  const grossEligible = eligibleEarnings.reduce((s, e) => s + e.creatorShareMinor, 0);
  const netAdjustment = negativeAdjustments.reduce((s, e) => s + e.creatorShareMinor, 0);
  const netPayableMinor = grossEligible + netAdjustment;

  if (netPayableMinor < 100) {
    throw new AppError(
      "INSUFFICIENT_PAYOUT_BALANCE",
      "Minimum eligible balance of ₹1.00 is required to initiate a payout.",
      400
    );
  }

  // Pick a source paymentId if available from the latest captured MarketplacePayment for Route transfer API
  const latestPayment = await MarketplacePayment.findOne({
    businessId: bId,
    status: "CAPTURED",
    providerPaymentId: { $exists: true },
  })
    .sort({ capturedAt: -1 })
    .lean();

  const payout = await CreatorPayout.create({
    businessId: bId,
    payoutAccountId: payoutAccount._id,
    provider: "RAZORPAY_ROUTE",
    providerMode: caps.livePayoutsEnabled ? "LIVE_ROUTE" : "TEST_MODE",
    amountMinor: netPayableMinor,
    currency: "INR",
    status: "QUEUED",
    reconciliationStatus: "UNRECONCILED",
    earningIds: [...eligibleEarnings.map((e) => e._id), ...negativeAdjustments.map((n) => n._id)],
    idempotencyKey: params.idempotencyKey,
    initiatedBy: Types.ObjectId.isValid(params.actorId) ? new Types.ObjectId(params.actorId) : undefined,
    initiatedAt: new Date(),
  });

  let transferResult;
  try {
    transferResult = await provider.createTransfer({
      linkedAccountId: payoutAccount.linkedAccountId,
      amountMinor: netPayableMinor,
      currency: "INR",
      sourcePaymentId: latestPayment?.providerPaymentId,
      idempotencyKey: `trf-${params.idempotencyKey}`,
      notes: {
        businessId: params.businessId,
        payoutId: payout._id.toString(),
      },
    });
  } catch (err) {
    payout.status = "FAILED";
    payout.failedAt = new Date();
    payout.failureReason = err instanceof Error ? err.message : "Transfer initiation failed.";
    await payout.save();
    throw err;
  }

  const transferRecord = await TransferRecord.create({
    payoutId: payout._id,
    businessId: bId,
    provider: "RAZORPAY_ROUTE",
    providerTransferId: transferResult.providerTransferId,
    providerPaymentId: latestPayment?.providerPaymentId,
    linkedAccountId: payoutAccount.linkedAccountId,
    amountMinor: netPayableMinor,
    currency: "INR",
    status: transferResult.status,
    idempotencyKey: `trf-${params.idempotencyKey}`,
    providerResponse: transferResult.providerResponse,
    statusHistory: [{ status: transferResult.status, at: new Date(), note: "Transfer submitted to provider" }],
  });

  // Submission moves payout to PROCESSING — NEVER SETTLED until webhook/reconciliation confirms!
  payout.status = "PROCESSING";
  await payout.save();

  await CreatorEarning.updateMany(
    { _id: { $in: payout.earningIds } },
    { $set: { status: "PAYOUT_PROCESSING", payoutId: payout._id } }
  );

  await postLedgerEntry({
    businessId: params.businessId,
    actorId: params.actorId,
    category: "CREATOR_PAYOUT",
    direction: "DEBIT",
    accountType: "CREATOR_PAYABLE",
    amountMinor: netPayableMinor,
    currency: "INR",
    referenceType: "CreatorPayout",
    referenceId: payout._id.toString(),
    idempotencyKey: `payout-debit-${payout._id.toString()}`,
    description: `Creator payout initiated (${transferResult.providerTransferId})`,
  });

  await recordAuditLog({
    businessId: params.businessId,
    actorId: params.actorId,
    action: "CREATOR_PAYOUT_INITIATED",
    resourceType: "CreatorPayout",
    resourceId: payout._id.toString(),
    metadata: {
      amountMinor: netPayableMinor,
      providerTransferId: transferResult.providerTransferId,
      providerMode: payout.providerMode,
    },
  });

  return {
    payout: { ...payout.toObject(), id: payout._id.toString() },
    transfer: { ...transferRecord.toObject(), id: transferRecord._id.toString() },
    duplicate: false,
  };
}

/**
 * Authoritative transfer lifecycle transitions from Razorpay Route webhooks or reconciliation.
 */
export async function applyTransferStatusTransition(params: {
  providerTransferId: string;
  targetStatus: "PROCESSED" | "SETTLED" | "FAILED" | "REVERSED";
  settlementId?: string;
  utr?: string;
  failureReason?: string;
  actorId?: string;
}) {
  await connectDB();
  const transfer = await TransferRecord.findOne({ providerTransferId: params.providerTransferId });
  if (!transfer) return null;

  const payout = await CreatorPayout.findById(transfer.payoutId);
  if (!payout) return null;

  if (transfer.status === params.targetStatus) {
    return { transfer: { ...transfer.toObject(), id: transfer._id.toString() }, duplicate: true };
  }

  transfer.status = params.targetStatus;
  if (params.settlementId) transfer.settlementId = params.settlementId;
  if (params.utr) transfer.utr = params.utr;
  if (params.failureReason) transfer.failureReason = params.failureReason;
  transfer.statusHistory.push({
    status: params.targetStatus,
    at: new Date(),
    note: params.failureReason || (params.settlementId ? `Settlement ${params.settlementId}` : undefined),
  });
  await transfer.save();

  const bizId = payout.businessId.toString();

  if (params.targetStatus === "SETTLED") {
    payout.status = "SETTLED";
    payout.settledAt = new Date();
    payout.reconciliationStatus = "RECONCILED";
    await payout.save();

    await CreatorEarning.updateMany(
      { _id: { $in: payout.earningIds } },
      { $set: { status: "SETTLED", settledAt: new Date() } }
    );

    await postLedgerEntry({
      businessId: bizId,
      actorId: params.actorId,
      category: "CREATOR_PAYOUT",
      direction: "CREDIT",
      accountType: "CREATOR_SETTLED",
      amountMinor: payout.amountMinor,
      currency: payout.currency,
      referenceType: "CreatorPayout",
      referenceId: payout._id.toString(),
      idempotencyKey: `payout-settled-${payout._id.toString()}`,
      description: `Creator payout settled by provider (${params.providerTransferId})`,
      metadata: { settlementId: params.settlementId, utr: params.utr },
    });
  } else if (params.targetStatus === "FAILED") {
    payout.status = "FAILED";
    payout.failedAt = new Date();
    payout.failureReason = params.failureReason || "Transfer failed at provider.";
    payout.reconciliationStatus = "RECONCILED";
    await payout.save();

    // Restore original earnings back to ELIGIBLE so creator can retry after fixing bank details
    await CreatorEarning.updateMany(
      { _id: { $in: payout.earningIds }, creatorShareMinor: { $gte: 0 } },
      { $set: { status: "ELIGIBLE", payoutId: undefined } }
    );
    await CreatorEarning.updateMany(
      { _id: { $in: payout.earningIds }, creatorShareMinor: { $lt: 0 } },
      { $set: { status: "NEGATIVE_ADJUSTMENT", payoutId: undefined } }
    );

    await postLedgerEntry({
      businessId: bizId,
      actorId: params.actorId,
      category: "CREATOR_PAYOUT",
      direction: "CREDIT",
      accountType: "CREATOR_PAYABLE",
      amountMinor: payout.amountMinor,
      currency: payout.currency,
      referenceType: "CreatorPayout",
      referenceId: payout._id.toString(),
      idempotencyKey: `payout-failed-restore-${payout._id.toString()}`,
      description: `Payout failed; payable balance restored (${params.failureReason || "provider failure"})`,
    });
  } else if (params.targetStatus === "REVERSED") {
    payout.status = "REVERSED";
    payout.failureReason = params.failureReason || "Transfer reversed.";
    payout.reconciliationStatus = "RECONCILED";
    await payout.save();

    await CreatorEarning.updateMany(
      { _id: { $in: payout.earningIds }, creatorShareMinor: { $gte: 0 } },
      { $set: { status: "REVERSED", reversedAt: new Date(), reversalReason: params.failureReason || "Transfer reversed" } }
    );

    await postLedgerEntry({
      businessId: bizId,
      actorId: params.actorId,
      category: "CREATOR_PAYOUT",
      direction: "CREDIT",
      accountType: "CREATOR_PAYABLE",
      amountMinor: payout.amountMinor,
      currency: payout.currency,
      referenceType: "CreatorPayout",
      referenceId: payout._id.toString(),
      idempotencyKey: `payout-reversed-${payout._id.toString()}`,
      description: `Transfer reversed (${params.providerTransferId})`,
    });
  }

  return {
    transfer: { ...transfer.toObject(), id: transfer._id.toString() },
    payout: { ...payout.toObject(), id: payout._id.toString() },
    duplicate: false,
  };
}

export async function reconcilePendingTransfers(businessId?: string) {
  await connectDB();
  const provider = getMarketplacePaymentProvider();
  const filter: Record<string, unknown> = { status: { $in: ["CREATED", "PENDING", "PROCESSED"] } };
  if (businessId && Types.ObjectId.isValid(businessId)) {
    filter.businessId = new Types.ObjectId(businessId);
  }
  const pendingTransfers = await TransferRecord.find(filter).limit(100);
  const results: Array<{ transferId: string; status: string }> = [];

  for (const trf of pendingTransfers) {
    if (!trf.providerTransferId) continue;
    const remote = await provider.fetchTransferStatus(trf.providerTransferId);
    if (
      remote.status === "SETTLED" ||
      remote.status === "FAILED" ||
      remote.status === "REVERSED" ||
      remote.status === "PROCESSED"
    ) {
      if (remote.status !== trf.status) {
        await applyTransferStatusTransition({
          providerTransferId: trf.providerTransferId,
          targetStatus: remote.status,
          settlementId: remote.settlementId,
          failureReason: remote.failureReason,
        });
      }
    }
    results.push({ transferId: trf.providerTransferId, status: remote.status });
  }

  return { checked: pendingTransfers.length, results };
}

/**
 * Separate refund processing for LMS_MARKETPLACE, SAAS_SUBSCRIPTION, and BUSINESS_PAYMENT.
 */
export async function processFinancialRefund(params: {
  category: "SAAS_SUBSCRIPTION" | "LMS_MARKETPLACE" | "BUSINESS_PAYMENT";
  businessId: string;
  sourcePaymentId: string;
  amountMinor?: number;
  reason: string;
  actorId: string;
  idempotencyKey: string;
  providerRefundId?: string;
}) {
  await connectDB();

  const existing = await RefundRecord.findOne({ idempotencyKey: params.idempotencyKey }).lean();
  if (existing) {
    return { refund: { ...existing, id: existing._id.toString() }, duplicate: true };
  }

  const bId = new Types.ObjectId(params.businessId);
  const provider = getMarketplacePaymentProvider();

  if (params.category === "LMS_MARKETPLACE") {
    // Locate by MarketplacePayment _id, providerPaymentId, or CoursePurchase razorpayPaymentId
    const mktPayment = await MarketplacePayment.findOne({
      businessId: bId,
      $or: [
        ...(Types.ObjectId.isValid(params.sourcePaymentId)
          ? [{ _id: new Types.ObjectId(params.sourcePaymentId) }]
          : []),
        { providerPaymentId: params.sourcePaymentId },
      ],
    });

    const purchase = mktPayment
      ? await CoursePurchase.findOne({ razorpayOrderId: mktPayment.providerOrderId })
      : await CoursePurchase.findOne({
          businessId: bId,
          $or: [
            ...(Types.ObjectId.isValid(params.sourcePaymentId)
              ? [{ _id: new Types.ObjectId(params.sourcePaymentId) }]
              : []),
            { razorpayPaymentId: params.sourcePaymentId },
          ],
        });

    if (!mktPayment && !purchase) {
      throw new AppError("NOT_FOUND", "Marketplace payment record not found.", 404);
    }

    const grossMinor = mktPayment?.grossAmountMinor ?? purchase!.amountMinor;
    const refundAmountMinor = Math.min(grossMinor, params.amountMinor ?? grossMinor);
    if (refundAmountMinor <= 0) {
      throw new AppError("INVALID_REFUND", "Refund amount must be positive.", 400);
    }

    const splitRatio = refundAmountMinor / grossMinor;
    const totalCreatorShare =
      mktPayment?.creatorShareMinor ?? purchase?.creatorEarningMinor ?? Math.round(grossMinor * 0.8);
    const totalCommission =
      mktPayment?.platformCommissionMinor ?? purchase?.platformFeeMinor ?? grossMinor - totalCreatorShare;
    const creatorReversalMinor = Math.round(totalCreatorShare * splitRatio);
    const platformCommissionReversalMinor = refundAmountMinor - creatorReversalMinor;

    const providerPayId = mktPayment?.providerPaymentId || purchase?.razorpayPaymentId;
    let resolvedProviderRefundId = params.providerRefundId;
    if (!resolvedProviderRefundId && providerPayId && isRazorpayConfigured()) {
      const rpRefund = await provider.createRefund({
        providerPaymentId: providerPayId,
        amountMinor: refundAmountMinor,
        notes: { category: "LMS_MARKETPLACE", businessId: params.businessId, reason: params.reason },
      });
      resolvedProviderRefundId = rpRefund.providerRefundId;
    }

    const earning = mktPayment ? await CreatorEarning.findOne({ paymentId: mktPayment._id }) : null;
    let creatorRecoveryMode:
      | "UNSETTLED_DEDUCTED"
      | "NEGATIVE_BALANCE"
      | "ALREADY_SETTLED_MANUAL_RECOVERY"
      | "NOT_APPLICABLE" = "NOT_APPLICABLE";

    if (earning) {
      if (earning.status === "PENDING" || earning.status === "ELIGIBLE") {
        earning.status = "REVERSED";
        earning.reversedAt = new Date();
        earning.reversalReason = params.reason;
        await earning.save();
        creatorRecoveryMode = "UNSETTLED_DEDUCTED";

        if (creatorReversalMinor > 0) {
          await postLedgerEntry({
            businessId: params.businessId,
            actorId: params.actorId,
            category: "REFUND",
            direction: "DEBIT",
            accountType: "CREATOR_PAYABLE",
            amountMinor: creatorReversalMinor,
            currency: "INR",
            referenceType: "RefundRecord",
            referenceId: params.idempotencyKey,
            idempotencyKey: `refund-creator-debit-${params.idempotencyKey}`,
            description: `Unsettled creator earning reversed for refund (${params.reason})`,
          });
        }
      } else if (earning.status === "SETTLED" || earning.status === "PAYOUT_PROCESSING") {
        // Already settled/in-flight: record negative balance adjustment for future earnings recovery,
        // never claiming guaranteed automatic bank recovery.
        creatorRecoveryMode = "NEGATIVE_BALANCE";
        await CreatorEarning.create({
          businessId: bId,
          orderId: earning.orderId,
          paymentId: new Types.ObjectId(), // unique synthetic key for negative adjustment entry
          courseId: earning.courseId,
          grossAmountMinor: 0,
          creatorShareMinor: -creatorReversalMinor,
          platformCommissionMinor: 0,
          currency: earning.currency,
          status: "NEGATIVE_ADJUSTMENT",
          availableAt: new Date(),
          reversalReason: `Refund on settled earning (${params.reason})`,
        });

        await postLedgerEntry({
          businessId: params.businessId,
          actorId: params.actorId,
          category: "REFUND",
          direction: "DEBIT",
          accountType: "REFUND_LIABILITY",
          amountMinor: creatorReversalMinor,
          currency: "INR",
          referenceType: "RefundRecord",
          referenceId: params.idempotencyKey,
          idempotencyKey: `refund-settled-negbal-${params.idempotencyKey}`,
          description: `Negative balance adjustment created for already-settled earning refund (${params.reason})`,
        });
      }
    }

    if (mktPayment) {
      mktPayment.status = refundAmountMinor >= grossMinor ? "REFUNDED" : "PARTIALLY_REFUNDED";
      await mktPayment.save();
      await MarketplaceOrder.findByIdAndUpdate(mktPayment.orderId, {
        $set: { status: refundAmountMinor >= grossMinor ? "REFUNDED" : "PARTIALLY_REFUNDED" },
      });
      await PlatformCommission.findOneAndUpdate(
        { paymentId: mktPayment._id },
        { $set: { status: "REVERSED", reversedAt: new Date() } }
      );
    }

    if (platformCommissionReversalMinor > 0) {
      await postLedgerEntry({
        businessId: params.businessId,
        actorId: params.actorId,
        category: "REFUND",
        direction: "DEBIT",
        accountType: "PLATFORM_COMMISSION",
        amountMinor: platformCommissionReversalMinor,
        currency: "INR",
        referenceType: "RefundRecord",
        referenceId: params.idempotencyKey,
        idempotencyKey: `refund-comm-debit-${params.idempotencyKey}`,
        description: `Startify 20% commission reversed on refund (${params.reason})`,
      });
    }

    if (purchase) {
      purchase.status = "REFUNDED";
      purchase.refundedAt = new Date();
      await purchase.save();
      await CourseEnrollment.findOneAndUpdate(
        { courseId: purchase.courseId, learnerUserId: purchase.learnerUserId },
        { $set: { status: "REFUNDED" } }
      );
    } else if (mktPayment) {
      await CourseEnrollment.findOneAndUpdate(
        { courseId: mktPayment.courseId, learnerUserId: mktPayment.learnerUserId },
        { $set: { status: "REFUNDED" } }
      );
    }

    const refund = await RefundRecord.create({
      category: "LMS_MARKETPLACE",
      businessId: bId,
      sourceOrderId: mktPayment?.orderId.toString(),
      sourcePaymentId: providerPayId || params.sourcePaymentId,
      providerRefundId: resolvedProviderRefundId,
      amountMinor: refundAmountMinor,
      creatorReversalMinor,
      platformCommissionReversalMinor: Math.min(totalCommission, platformCommissionReversalMinor),
      creatorRecoveryMode,
      enrollmentRevoked: true,
      currency: "INR",
      status: "PROCESSED",
      reason: params.reason,
      idempotencyKey: params.idempotencyKey,
      initiatedBy: Types.ObjectId.isValid(params.actorId) ? new Types.ObjectId(params.actorId) : undefined,
      processedAt: new Date(),
    });

    await recordAuditLog({
      businessId: params.businessId,
      actorId: params.actorId,
      action: "LMS_MARKETPLACE_REFUND_PROCESSED",
      resourceType: "RefundRecord",
      resourceId: refund._id.toString(),
      metadata: {
        amountMinor: refundAmountMinor,
        creatorReversalMinor,
        platformCommissionReversalMinor,
        creatorRecoveryMode,
      },
    });

    return { refund: { ...refund.toObject(), id: refund._id.toString() }, duplicate: false };
  }

  if (params.category === "SAAS_SUBSCRIPTION") {
    const subTx = await SubscriptionTransaction.findOne({
      businessId: bId,
      $or: [
        ...(Types.ObjectId.isValid(params.sourcePaymentId)
          ? [{ _id: new Types.ObjectId(params.sourcePaymentId) }]
          : []),
        { razorpayPaymentId: params.sourcePaymentId },
      ],
    });
    const pay = await Payment.findOne({
      businessId: bId,
      flow: "SAAS_SUBSCRIPTION",
      $or: [
        ...(Types.ObjectId.isValid(params.sourcePaymentId)
          ? [{ _id: new Types.ObjectId(params.sourcePaymentId) }]
          : []),
        { razorpayPaymentId: params.sourcePaymentId },
      ],
    });
    if (!subTx && !pay) {
      throw new AppError("NOT_FOUND", "SaaS subscription payment not found.", 404);
    }
    const grossMinor = subTx?.amountMinor ?? pay!.amountMinor;
    const refundAmountMinor = Math.min(grossMinor, params.amountMinor ?? grossMinor);
    const providerPayId = subTx?.razorpayPaymentId || pay?.razorpayPaymentId;

    let resolvedRefundId = params.providerRefundId;
    if (!resolvedRefundId && providerPayId && isRazorpayConfigured()) {
      const rpRefund = await provider.createRefund({
        providerPaymentId: providerPayId,
        amountMinor: refundAmountMinor,
        notes: { category: "SAAS_SUBSCRIPTION", businessId: params.businessId },
      });
      resolvedRefundId = rpRefund.providerRefundId;
    }

    if (subTx) {
      subTx.status = "REFUNDED";
      subTx.refundedAt = new Date();
      await subTx.save();
    }
    if (pay) {
      pay.status = "REFUNDED";
      await pay.save();
    }

    await postLedgerEntry({
      businessId: params.businessId,
      actorId: params.actorId,
      category: "SAAS_SUBSCRIPTION",
      direction: "DEBIT",
      accountType: "PLATFORM_SAAS",
      amountMinor: refundAmountMinor,
      currency: "INR",
      referenceType: "RefundRecord",
      referenceId: params.idempotencyKey,
      idempotencyKey: `saas-refund-${params.idempotencyKey}`,
      description: `SaaS subscription refund (${params.reason})`,
    });

    const refund = await RefundRecord.create({
      category: "SAAS_SUBSCRIPTION",
      businessId: bId,
      sourcePaymentId: providerPayId || params.sourcePaymentId,
      providerRefundId: resolvedRefundId,
      amountMinor: refundAmountMinor,
      creatorReversalMinor: 0,
      platformCommissionReversalMinor: 0,
      creatorRecoveryMode: "NOT_APPLICABLE",
      enrollmentRevoked: false,
      currency: "INR",
      status: "PROCESSED",
      reason: params.reason,
      idempotencyKey: params.idempotencyKey,
      initiatedBy: Types.ObjectId.isValid(params.actorId) ? new Types.ObjectId(params.actorId) : undefined,
      processedAt: new Date(),
    });

    return { refund: { ...refund.toObject(), id: refund._id.toString() }, duplicate: false };
  }

  // BUSINESS_PAYMENT refund (customer -> business direct; zero LMS commission!)
  const bizTx = await WebsitePaymentTransaction.findOne({
    businessId: bId,
    $or: [
      ...(Types.ObjectId.isValid(params.sourcePaymentId)
        ? [{ _id: new Types.ObjectId(params.sourcePaymentId) }]
        : []),
      { razorpayPaymentId: params.sourcePaymentId },
      { referenceId: params.sourcePaymentId },
    ],
  });
  const directPay = await Payment.findOne({
    businessId: bId,
    flow: "BUSINESS_CUSTOMER",
    $or: [
      ...(Types.ObjectId.isValid(params.sourcePaymentId)
        ? [{ _id: new Types.ObjectId(params.sourcePaymentId) }]
        : []),
      { razorpayPaymentId: params.sourcePaymentId },
    ],
  });

  if (!bizTx && !directPay) {
    throw new AppError("NOT_FOUND", "Business payment transaction not found.", 404);
  }
  const grossMinor = bizTx?.amountMinor ?? directPay!.amountMinor;
  const refundAmountMinor = Math.min(grossMinor, params.amountMinor ?? grossMinor);

  if (bizTx) {
    bizTx.status = "REFUNDED";
    await bizTx.save();
  }
  if (directPay) {
    directPay.status = "REFUNDED";
    await directPay.save();
  }

  await postLedgerEntry({
    businessId: params.businessId,
    actorId: params.actorId,
    category: "BUSINESS_PAYMENT",
    direction: "DEBIT",
    accountType: "BUSINESS_DIRECT",
    amountMinor: refundAmountMinor,
    currency: "INR",
    referenceType: "RefundRecord",
    referenceId: params.idempotencyKey,
    idempotencyKey: `biz-refund-${params.idempotencyKey}`,
    description: `Business payment refund (${params.reason})`,
  });

  const refund = await RefundRecord.create({
    category: "BUSINESS_PAYMENT",
    businessId: bId,
    sourcePaymentId: bizTx?.razorpayPaymentId || directPay?.razorpayPaymentId || params.sourcePaymentId,
    providerRefundId: params.providerRefundId,
    amountMinor: refundAmountMinor,
    creatorReversalMinor: 0,
    platformCommissionReversalMinor: 0,
    creatorRecoveryMode: "NOT_APPLICABLE",
    enrollmentRevoked: false,
    currency: "INR",
    status: "PROCESSED",
    reason: params.reason,
    idempotencyKey: params.idempotencyKey,
    initiatedBy: Types.ObjectId.isValid(params.actorId) ? new Types.ObjectId(params.actorId) : undefined,
    processedAt: new Date(),
  });

  return { refund: { ...refund.toObject(), id: refund._id.toString() }, duplicate: false };
}

/**
 * Chargeback & Dispute handling (webhook or admin action).
 */
export async function recordOrUpdateDispute(params: {
  providerDisputeId: string;
  sourcePaymentId: string;
  amountMinor: number;
  status: "OPEN" | "UNDER_REVIEW" | "WON" | "LOST" | "CLOSED";
  reasonCode?: string;
  reasonDescription?: string;
  category?: "SAAS_SUBSCRIPTION" | "LMS_MARKETPLACE" | "BUSINESS_PAYMENT";
  businessId?: string;
  actorId?: string;
  resolutionNotes?: string;
}) {
  await connectDB();

  let category = params.category;
  let businessId = params.businessId;
  let sourceOrderId: string | undefined;

  const mktPayment = await MarketplacePayment.findOne({ providerPaymentId: params.sourcePaymentId });
  if (mktPayment) {
    category = "LMS_MARKETPLACE";
    businessId = mktPayment.businessId.toString();
    sourceOrderId = mktPayment.orderId.toString();
  } else if (!category || !businessId) {
    const subTx = await SubscriptionTransaction.findOne({ razorpayPaymentId: params.sourcePaymentId }).lean();
    if (subTx) {
      category = "SAAS_SUBSCRIPTION";
      businessId = subTx.businessId.toString();
    } else {
      const bizTx = await WebsitePaymentTransaction.findOne({ razorpayPaymentId: params.sourcePaymentId }).lean();
      if (bizTx) {
        category = "BUSINESS_PAYMENT";
        businessId = bizTx.businessId.toString();
      }
    }
  }

  if (!category || !businessId) {
    return null;
  }

  const bId = new Types.ObjectId(businessId);
  let creatorHoldMinor = 0;

  if (category === "LMS_MARKETPLACE" && mktPayment) {
    creatorHoldMinor = Math.min(mktPayment.creatorShareMinor, Math.round(params.amountMinor * 0.8));

    if (params.status === "OPEN" || params.status === "UNDER_REVIEW") {
      mktPayment.status = "DISPUTED";
      await mktPayment.save();
      await MarketplaceOrder.findByIdAndUpdate(mktPayment.orderId, { $set: { status: "DISPUTED" } });

      // Put unsettled creator earning into PENDING hold if still ELIGIBLE
      await CreatorEarning.updateOne(
        { paymentId: mktPayment._id, status: "ELIGIBLE" },
        { $set: { status: "PENDING" } }
      );

      await postLedgerEntry({
        businessId,
        actorId: params.actorId,
        category: "DISPUTE",
        direction: "DEBIT",
        accountType: "DISPUTE_HOLD",
        amountMinor: params.amountMinor,
        currency: "INR",
        referenceType: "DisputeRecord",
        referenceId: params.providerDisputeId,
        idempotencyKey: `dispute-open-${params.providerDisputeId}`,
        description: `Chargeback/dispute opened (${params.providerDisputeId})`,
      });
    } else if (params.status === "LOST") {
      const earning = await CreatorEarning.findOne({ paymentId: mktPayment._id });
      if (earning) {
        if (earning.status === "PENDING" || earning.status === "ELIGIBLE") {
          earning.status = "REVERSED";
          earning.reversedAt = new Date();
          earning.reversalReason = `Dispute lost (${params.providerDisputeId})`;
          await earning.save();
        } else if (earning.status === "SETTLED" || earning.status === "PAYOUT_PROCESSING") {
          await CreatorEarning.create({
            businessId: bId,
            orderId: earning.orderId,
            paymentId: new Types.ObjectId(),
            courseId: earning.courseId,
            grossAmountMinor: 0,
            creatorShareMinor: -creatorHoldMinor,
            platformCommissionMinor: 0,
            currency: earning.currency,
            status: "NEGATIVE_ADJUSTMENT",
            reversalReason: `Dispute lost on settled earning (${params.providerDisputeId})`,
          });
        }
      }
      await PlatformCommission.findOneAndUpdate(
        { paymentId: mktPayment._id },
        { $set: { status: "REVERSED", reversedAt: new Date() } }
      );
      await CourseEnrollment.findOneAndUpdate(
        { courseId: mktPayment.courseId, learnerUserId: mktPayment.learnerUserId },
        { $set: { status: "REVOKED" } }
      );
      await postLedgerEntry({
        businessId,
        actorId: params.actorId,
        category: "DISPUTE",
        direction: "DEBIT",
        accountType: "MARKETPLACE_ESCROW",
        amountMinor: params.amountMinor,
        currency: "INR",
        referenceType: "DisputeRecord",
        referenceId: params.providerDisputeId,
        idempotencyKey: `dispute-lost-${params.providerDisputeId}`,
        description: `Dispute lost; access revoked (${params.providerDisputeId})`,
      });
    } else if (params.status === "WON") {
      mktPayment.status = "CAPTURED";
      await mktPayment.save();
      await MarketplaceOrder.findByIdAndUpdate(mktPayment.orderId, { $set: { status: "PAID" } });
      await CreatorEarning.updateOne(
        { paymentId: mktPayment._id, status: "PENDING" },
        { $set: { status: "ELIGIBLE" } }
      );
      await postLedgerEntry({
        businessId,
        actorId: params.actorId,
        category: "DISPUTE",
        direction: "CREDIT",
        accountType: "DISPUTE_HOLD",
        amountMinor: params.amountMinor,
        currency: "INR",
        referenceType: "DisputeRecord",
        referenceId: params.providerDisputeId,
        idempotencyKey: `dispute-won-${params.providerDisputeId}`,
        description: `Dispute won; hold released (${params.providerDisputeId})`,
      });
    }
  }

  const dispute = await DisputeRecord.findOneAndUpdate(
    { providerDisputeId: params.providerDisputeId },
    {
      $set: {
        category,
        businessId: bId,
        sourceOrderId,
        sourcePaymentId: params.sourcePaymentId,
        amountMinor: params.amountMinor,
        creatorHoldMinor,
        status: params.status,
        ...(params.reasonCode ? { reasonCode: params.reasonCode } : {}),
        ...(params.reasonDescription ? { reasonDescription: params.reasonDescription } : {}),
        ...(params.resolutionNotes ? { resolutionNotes: params.resolutionNotes } : {}),
        ...(params.status === "WON" || params.status === "LOST" || params.status === "CLOSED"
          ? {
              resolvedAt: new Date(),
              ...(params.actorId && Types.ObjectId.isValid(params.actorId)
                ? { resolvedBy: new Types.ObjectId(params.actorId) }
                : {}),
            }
          : {}),
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  return { ...dispute.toObject(), id: dispute._id.toString() };
}

/**
 * Helper to check/expire subscription grace periods.
 */
export async function checkSubscriptionGracePeriods() {
  await connectDB();
  const now = new Date();
  const expired = await Subscription.updateMany(
    {
      status: "PAST_DUE",
      gracePeriodEndsAt: { $lte: now },
    },
    {
      $set: {
        status: "HALTED",
      },
    }
  );
  return { transitionedToHalted: expired.modifiedCount };
}
