import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { GET as adminFinanceGet, POST as adminFinancePost } from "@/app/api/admin/finance/route";
import { GET as adminSubInvoiceGet } from "@/app/api/admin/finance/subscription-invoice/[transactionId]/route";
import { generateServerSubscriptionInvoicePdfBuffer } from "@/server/pdf/subscription-invoice-pdf";
import { RazorpayRouteMarketplaceProvider } from "@/server/integrations/marketplace-provider";
import {
  CourseEnrollment,
  CreatorEarning,
  CreatorPayout,
  CreatorPayoutAccount,
  DisputeRecord,
  FinancialLedgerEntry,
  MarketplaceOrder,
  MarketplacePayment,
  PlatformCommission,
  RefundRecord,
  Subscription,
  SubscriptionTransaction,
  TransferRecord,
} from "@/server/models";
import { hmacSha256Hex } from "@/server/security/crypto";
import { adminPerformFinanceAction, getAdminFinanceControlCenter } from "@/server/services/admin-finance.service";
import { registerUser } from "@/server/services/auth.service";
import { listCustomers } from "@/server/services/crm.service";
import { getBusinessEntitlements } from "@/server/services/entitlement.service";
import { computeMarketplaceSplitPaise } from "@/server/services/ledger.service";
import { createBusinessCourse, getProtectedCoursePlayerData, upsertCourseLesson, upsertCourseSection } from "@/server/services/lms.service";
import {
  checkSubscriptionGracePeriods,
  createCreatorPayout,
  finalizeCapturedMarketplacePayment,
  getCreatorFinanceDashboard,
  initiateCreatorPayoutOnboarding,
  processFinancialRefund,
  reconcilePendingTransfers,
  updateCreatorPayoutAccountStatus,
} from "@/server/services/marketplace-finance.service";
import {
  cancelBusinessSubscription,
  getSubscriptionInvoiceDetails,
  processRazorpayWebhook,
  verifyAndActivateSubscription,
} from "@/server/services/subscription.service";
import { createBusinessWorkspace } from "@/server/services/workspace.service";

const { mockSessionRef } = vi.hoisted(() => ({
  mockSessionRef: { current: null as null | { userId: string; email: string; isPlatformAdmin: boolean } },
}));

vi.mock("@/server/auth/session", async () => {
  const actual = await vi.importActual<typeof import("@/server/auth/session")>("@/server/auth/session");
  return {
    ...actual,
    getAuthenticatedSession: async () =>
      mockSessionRef.current
        ? {
            userId: mockSessionRef.current.userId,
            sessionId: "test-session",
            user: {
              id: mockSessionRef.current.userId,
              name: "Test User",
              email: mockSessionRef.current.email,
              emailVerified: true,
              systemRole: mockSessionRef.current.isPlatformAdmin ? "SUPER_ADMIN" : "USER",
              isPlatformAdmin: mockSessionRef.current.isPlatformAdmin,
              status: "ACTIVE",
            },
          }
        : null,
  };
});

describe("Payments, SaaS Subscriptions, LMS 80/20 Marketplace, Payouts & Admin Finance", () => {
  beforeEach(() => {
    mockSessionRef.current = null;
    process.env.RAZORPAY_ROUTE_ENABLED = "false";
    process.env.RAZORPAY_ROUTE_APPROVED = "false";
    vi.spyOn(RazorpayRouteMarketplaceProvider.prototype, "createRefund").mockResolvedValue({
      providerRefundId: "rfnd_mock_001",
      status: "PROCESSED",
    });
  });

  it("handles SaaS subscription purchase, renewal, failed payment grace period, invoice & cancellation", async () => {
    const owner = await registerUser({
      name: "SaaS Owner",
      email: "saasowner@test.in",
      password: "Password123",
    });
    const ws = await createBusinessWorkspace({
      userId: owner.user.id,
      name: "SaaS Studio",
      industry: "SALON",
    });

    // 1. Purchase Growth Monthly (₹2,499 = 249900 paise)
    const orderId = "order_saas_001";
    const paymentId = "pay_saas_001";
    const sig = hmacSha256Hex(process.env.RAZORPAY_KEY_SECRET!, `${orderId}|${paymentId}`);

    const activation = await verifyAndActivateSubscription({
      businessId: ws.businessId,
      actorId: owner.user.id,
      planId: "GROWTH",
      billingInterval: "MONTHLY",
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: sig,
    });
    expect(activation.subscription.planId).toBe("GROWTH");
    expect(activation.subscription.status).toBe("ACTIVE");

    const txs = await SubscriptionTransaction.find({ businessId: new Types.ObjectId(ws.businessId) }).lean();
    expect(txs).toHaveLength(1);
    expect(txs[0].amountMinor).toBe(249900);

    const invoice = await getSubscriptionInvoiceDetails(ws.businessId, txs[0]._id.toString());
    expect(invoice.totalMinor).toBe(249900);
    expect(invoice.invoiceNumber).toBe(txs[0].invoiceNumber);
    expect(invoice.businessSnapshot.name).toBe("Startify Technologies");

    const pdfBuf = generateServerSubscriptionInvoicePdfBuffer(invoice);
    expect(pdfBuf.subarray(0, 5).toString("utf8")).toBe("%PDF-");

    // 2. Renewal via subscription.charged webhook
    await Subscription.findOneAndUpdate(
      { businessId: new Types.ObjectId(ws.businessId) },
      { $set: { razorpaySubscriptionId: "sub_rp_001" } }
    );
    const renewPayload = JSON.stringify({
      event: "subscription.charged",
      payload: {
        subscription: {
          entity: {
            id: "sub_rp_001",
            current_start: Math.floor(Date.now() / 1000),
            current_end: Math.floor(Date.now() / 1000) + 30 * 86400,
            notes: { planId: "GROWTH", billingInterval: "MONTHLY" },
          },
        },
        payment: { entity: { id: "pay_saas_renew_002", amount: 249900 } },
      },
    });
    const renewSig = hmacSha256Hex(process.env.RAZORPAY_WEBHOOK_SECRET!, renewPayload);
    await processRazorpayWebhook({
      rawBody: renewPayload,
      signature: renewSig,
      eventIdHeader: "evt_sub_renew_001",
    });

    expect(
      await SubscriptionTransaction.countDocuments({
        businessId: new Types.ObjectId(ws.businessId),
        status: "CAPTURED",
      })
    ).toBe(2);

    // 3. Failed subscription payment -> PAST_DUE with 7-day grace period preserves GROWTH entitlements
    const failPayload = JSON.stringify({
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: "pay_saas_fail_003",
            amount: 249900,
            error_description: "Insufficient funds",
            notes: { flow: "SAAS_SUBSCRIPTION", businessId: ws.businessId },
          },
        },
      },
    });
    const failSig = hmacSha256Hex(process.env.RAZORPAY_WEBHOOK_SECRET!, failPayload);
    await processRazorpayWebhook({
      rawBody: failPayload,
      signature: failSig,
      eventIdHeader: "evt_sub_fail_001",
    });

    const entDuringGrace = await getBusinessEntitlements(ws.businessId);
    expect(entDuringGrace.status).toBe("PAST_DUE");
    expect(entDuringGrace.planId).toBe("GROWTH");

    // When grace period expires, checkSubscriptionGracePeriods transitions to HALTED -> falls back to FREE
    await Subscription.updateOne(
      { businessId: new Types.ObjectId(ws.businessId) },
      { $set: { gracePeriodEndsAt: new Date(Date.now() - 60_000) } }
    );
    await checkSubscriptionGracePeriods();
    const entExpired = await getBusinessEntitlements(ws.businessId);
    expect(entExpired.status).toBe("HALTED");
    expect(entExpired.planId).toBe("FREE");

    // 4. Subscription cancellation
    await Subscription.updateOne(
      { businessId: new Types.ObjectId(ws.businessId) },
      { $set: { status: "ACTIVE", planId: "GROWTH" } }
    );
    const cancelled = await cancelBusinessSubscription(ws.businessId, owner.user.id);
    expect(cancelled.subscription.cancelAtPeriodEnd).toBe(true);
  });

  it("computes exact 80/20 paise split, rejects invalid/duplicate webhooks, handles refunds, chargebacks & payout lifecycle", async () => {
    // Exact integer paise split verification
    expect(computeMarketplaceSplitPaise(100000)).toMatchObject({
      grossAmountMinor: 100000,
      creatorShareMinor: 80000,
      platformCommissionMinor: 20000,
    });
    const oddSplit = computeMarketplaceSplitPaise(99901);
    expect(oddSplit.creatorShareMinor + oddSplit.platformCommissionMinor).toBe(99901);

    const creator = await registerUser({
      name: "Course Creator",
      email: "creator@academy.in",
      password: "Password123",
    });
    const learner = await registerUser({
      name: "Student Buyer",
      email: "buyer@student.in",
      password: "Password123",
      accountType: "LEARNER",
    });
    const biz = await createBusinessWorkspace({
      userId: creator.user.id,
      name: "Creator Tech School",
      industry: "COACHING",
    });

    const course = await createBusinessCourse(biz.businessId, creator.user.id, {
      title: "Production TypeScript",
      description: "Full production TypeScript architecture course.",
      instructorName: "Prof. Dev",
      priceMinor: 100000, // ₹1,000
      status: "PUBLISHED",
    });
    const sec = await upsertCourseSection(biz.businessId, course.id, { title: "Module 1", order: 0 });
    await upsertCourseLesson(biz.businessId, course.id, sec.id, {
      title: "Intro",
      videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });

    // Creator onboarding (stores masked account only)
    const onboarded = await initiateCreatorPayoutOnboarding(biz.businessId, creator.user.id, {
      legalBusinessName: "Creator Tech School LLP",
      businessType: "llp",
      contactName: "Course Creator",
      email: "creator@academy.in",
      phone: "+919876543210",
      bankName: "HDFC Bank",
      accountNumberLast4OrRaw: "50100012345678",
      ifscCode: "HDFC0001234",
    });
    expect(onboarded.maskedAccountNumber).toBe("**********5678");
    expect(onboarded.ifscPrefix).toBe("HDFC");
    const acctInDb = await CreatorPayoutAccount.findById(onboarded.id).lean();
    expect(JSON.stringify(acctInDb)).not.toContain("50100012345678");

    await updateCreatorPayoutAccountStatus({ businessId: biz.businessId, status: "ACTIVE" });

    // Simulate course purchase capture via webhook + invalid signature + duplicate protection
    await MarketplaceOrder.create({
      businessId: new Types.ObjectId(biz.businessId),
      courseId: new Types.ObjectId(course.id),
      learnerUserId: new Types.ObjectId(learner.user.id),
      grossAmountMinor: 100000,
      creatorShareBps: 8000,
      platformCommissionBps: 2000,
      creatorShareMinor: 80000,
      platformCommissionMinor: 20000,
      currency: "INR",
      idempotencyKey: "ord-idem-001",
      status: "CREATED",
    }).then(async (ord) => {
      await MarketplacePayment.create({
        orderId: ord._id,
        businessId: new Types.ObjectId(biz.businessId),
        courseId: new Types.ObjectId(course.id),
        learnerUserId: new Types.ObjectId(learner.user.id),
        provider: "RAZORPAY",
        providerOrderId: "order_mkt_100",
        grossAmountMinor: 100000,
        creatorShareMinor: 80000,
        platformCommissionMinor: 20000,
        currency: "INR",
        status: "INITIATED",
        signatureVerified: false,
        idempotencyKey: "pay-idem-001",
      });
    });

    const capturePayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_mkt_100",
            order_id: "order_mkt_100",
            amount: 100000,
            notes: { flow: "LMS_COURSE_PURCHASE", businessId: biz.businessId },
          },
        },
      },
    });

    // Reject invalid webhook signature
    await expect(
      processRazorpayWebhook({
        rawBody: capturePayload,
        signature: "bad_signature_hex",
        eventIdHeader: "evt_mkt_bad",
      })
    ).rejects.toMatchObject({ code: "INVALID_WEBHOOK_SIGNATURE" });

    // Accept valid webhook & verify duplicate protection
    const validWebhookSig = hmacSha256Hex(process.env.RAZORPAY_WEBHOOK_SECRET!, capturePayload);
    const wh1 = await processRazorpayWebhook({
      rawBody: capturePayload,
      signature: validWebhookSig,
      eventIdHeader: "evt_mkt_capture_100",
    });
    expect(wh1.duplicate).toBe(false);

    const wh2 = await processRazorpayWebhook({
      rawBody: capturePayload,
      signature: validWebhookSig,
      eventIdHeader: "evt_mkt_capture_100",
    });
    expect(wh2.duplicate).toBe(true);

    // Check ledger, earnings & commission
    const earning = await CreatorEarning.findOne({ businessId: new Types.ObjectId(biz.businessId) }).lean();
    expect(earning?.creatorShareMinor).toBe(80000);
    expect(earning?.status).toBe("ELIGIBLE");
    const comm = await PlatformCommission.findOne({ businessId: new Types.ObjectId(biz.businessId) }).lean();
    expect(comm?.commissionMinor).toBe(20000);

    // Enrolled Startify Learn student is automatically synced into creator Students/Customers & Invoices directory
    const syncedCustomers = await listCustomers({ businessId: biz.businessId });
    const syncedStudent = syncedCustomers.items.find((c) => c.email === "buyer@student.in");
    expect(syncedStudent).toBeTruthy();
    expect(syncedStudent?.source).toBe("STARTIFY_LEARN");
    expect(syncedStudent?.totalSpentMinor).toBe(100000);

    // Request creator payout -> stays PROCESSING (never settled on submission!)
    const payoutRes = await createCreatorPayout({
      businessId: biz.businessId,
      actorId: creator.user.id,
      idempotencyKey: "payout-req-001",
    });
    expect(payoutRes.payout.status).toBe("PROCESSING");
    const trfId = payoutRes.transfer!.providerTransferId!;

    // Payout failure webhook restores earning back to ELIGIBLE
    const failTransferPayload = JSON.stringify({
      event: "transfer.failed",
      payload: {
        transfer: {
          entity: {
            id: trfId,
            status: "failed",
            error: { description: "Beneficiary bank offline" },
          },
        },
      },
    });
    await processRazorpayWebhook({
      rawBody: failTransferPayload,
      signature: hmacSha256Hex(process.env.RAZORPAY_WEBHOOK_SECRET!, failTransferPayload),
      eventIdHeader: "evt_trf_fail_001",
    });
    const failedPayout = await CreatorPayout.findById(payoutRes.payout.id).lean();
    expect(failedPayout?.status).toBe("FAILED");
    const restoredEarning = await CreatorEarning.findById(earning!._id).lean();
    expect(restoredEarning?.status).toBe("ELIGIBLE");

    // Retry payout -> then reconcile + settle via transfer.settled webhook
    const payoutRes2 = await createCreatorPayout({
      businessId: biz.businessId,
      actorId: creator.user.id,
      idempotencyKey: "payout-req-002",
    });
    const trfId2 = payoutRes2.transfer!.providerTransferId!;
    const reconcileRes = await reconcilePendingTransfers(biz.businessId);
    expect(reconcileRes.checked).toBe(1);

    const settlePayload = JSON.stringify({
      event: "transfer.settled",
      payload: {
        transfer: {
          entity: {
            id: trfId2,
            status: "processed",
            settlement_status: "settled",
            recipient_settlement_id: "setl_test_999",
          },
        },
      },
    });
    await processRazorpayWebhook({
      rawBody: settlePayload,
      signature: hmacSha256Hex(process.env.RAZORPAY_WEBHOOK_SECRET!, settlePayload),
      eventIdHeader: "evt_trf_settle_002",
    });
    const settledPayout = await CreatorPayout.findById(payoutRes2.payout.id).lean();
    expect(settledPayout?.status).toBe("SETTLED");
    expect(settledPayout?.reconciliationStatus).toBe("RECONCILED");

    // Transfer reversal webhook
    const reversePayload = JSON.stringify({
      event: "transfer.reversed",
      payload: { transfer: { entity: { id: trfId2, status: "reversed" } } },
    });
    await processRazorpayWebhook({
      rawBody: reversePayload,
      signature: hmacSha256Hex(process.env.RAZORPAY_WEBHOOK_SECRET!, reversePayload),
      eventIdHeader: "evt_trf_rev_002",
    });
    const revTransfer = await TransferRecord.findOne({ providerTransferId: trfId2 }).lean();
    expect(revTransfer?.status).toBe("REVERSED");

    // Second purchase -> Refund & Chargeback flow
    const ord2 = await MarketplaceOrder.create({
      businessId: new Types.ObjectId(biz.businessId),
      courseId: new Types.ObjectId(course.id),
      learnerUserId: new Types.ObjectId(learner.user.id),
      grossAmountMinor: 100000,
      creatorShareBps: 8000,
      platformCommissionBps: 2000,
      creatorShareMinor: 80000,
      platformCommissionMinor: 20000,
      currency: "INR",
      idempotencyKey: "ord-idem-002",
      status: "CREATED",
    });
    await MarketplacePayment.create({
      orderId: ord2._id,
      businessId: new Types.ObjectId(biz.businessId),
      courseId: new Types.ObjectId(course.id),
      learnerUserId: new Types.ObjectId(learner.user.id),
      provider: "RAZORPAY",
      providerOrderId: "order_mkt_200",
      grossAmountMinor: 100000,
      creatorShareMinor: 80000,
      platformCommissionMinor: 20000,
      currency: "INR",
      status: "INITIATED",
      signatureVerified: false,
      idempotencyKey: "pay-idem-002",
    });
    await finalizeCapturedMarketplacePayment({
      providerOrderId: "order_mkt_200",
      providerPaymentId: "pay_mkt_200",
      signatureVerified: true,
    });

    // Chargeback dispute created -> then lost
    const disputePayload = JSON.stringify({
      event: "payment.dispute.created",
      payload: {
        dispute: {
          entity: {
            id: "disp_test_001",
            payment_id: "pay_mkt_200",
            amount: 100000,
            reason_code: "chargeback",
            reason_description: "Unauthorized card use",
          },
        },
      },
    });
    await processRazorpayWebhook({
      rawBody: disputePayload,
      signature: hmacSha256Hex(process.env.RAZORPAY_WEBHOOK_SECRET!, disputePayload),
      eventIdHeader: "evt_disp_open_001",
    });
    expect(await DisputeRecord.countDocuments({ providerDisputeId: "disp_test_001", status: "OPEN" })).toBe(1);

    // Refund on already-settled / disputed purchase revokes enrollment & records RefundRecord
    const refundRes = await processFinancialRefund({
      category: "LMS_MARKETPLACE",
      businessId: biz.businessId,
      sourcePaymentId: "pay_mkt_200",
      reason: "Confirmed student refund",
      actorId: creator.user.id,
      idempotencyKey: "ref-idem-001",
    });
    expect(refundRes.refund.enrollmentRevoked).toBe(true);
    expect(await RefundRecord.countDocuments({ businessId: new Types.ObjectId(biz.businessId) })).toBe(1);

    const enrAfterRefund = await CourseEnrollment.findOne({
      courseId: new Types.ObjectId(course.id),
      learnerUserId: new Types.ObjectId(learner.user.id),
    }).lean();
    expect(enrAfterRefund?.status).toBe("REFUNDED");

    await expect(getProtectedCoursePlayerData(learner.user.id, course.id)).rejects.toMatchObject({
      code: "ENROLLMENT_REQUIRED",
    });

    // Creator dashboard & ledger entries exist
    const dash = await getCreatorFinanceDashboard(biz.businessId);
    expect(dash.metrics.totalCourseSalesCount).toBe(2);
    expect(await FinancialLedgerEntry.countDocuments({ businessId: new Types.ObjectId(biz.businessId) })).toBeGreaterThan(0);

    // Immutability check: updateOne on FinancialLedgerEntry throws
    await expect(
      FinancialLedgerEntry.updateOne({}, { $set: { amountMinor: 1 } })
    ).rejects.toThrow();
  });

  it("blocks unauthorized admin finance access and permits authorized finance admin actions with audit trail", async () => {
    const normalUser = await registerUser({
      name: "Normal User",
      email: "normal@user.in",
      password: "Password123",
    });
    process.env.ADMIN_EMAILS = "financeadmin@startify.in";
    const adminUser = await registerUser({
      name: "Finance Admin",
      email: "financeadmin@startify.in",
      password: "Password123",
    });
    const biz = await createBusinessWorkspace({
      userId: normalUser.user.id,
      name: "Audited Academy",
      industry: "COACHING",
    });

    // 1. Unauthenticated -> 401
    mockSessionRef.current = null;
    const unauthRes = await adminFinanceGet();
    expect(unauthRes.status).toBe(401);

    // 2. Non-admin user -> 403
    mockSessionRef.current = {
      userId: normalUser.user.id,
      email: normalUser.user.email,
      isPlatformAdmin: false,
    };
    const forbiddenGet = await adminFinanceGet();
    expect(forbiddenGet.status).toBe(403);

    const forbiddenPost = await adminFinancePost(
      new Request("http://localhost:3000/api/admin/finance", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "toggle_creator_selling",
          businessId: biz.businessId,
          enabled: false,
          reason: "Unauthorized attempt",
        }),
      })
    );
    expect(forbiddenPost.status).toBe(403);

    // 3. Authorized finance admin -> 200 & writes AdminAuditLog
    mockSessionRef.current = {
      userId: adminUser.user.id,
      email: adminUser.user.email,
      isPlatformAdmin: true,
    };
    const okGet = await adminFinanceGet();
    expect(okGet.status).toBe(200);

    await adminPerformFinanceAction({
      actorId: adminUser.user.id,
      actorEmail: adminUser.user.email,
      body: {
        action: "adjust_subscription",
        businessId: biz.businessId,
        planId: "SCALE",
        billingInterval: "YEARLY",
        status: "ACTIVE",
        extendDays: 365,
        reason: "Partner grant approved by CFO",
      },
    });

    const controlCenter = await getAdminFinanceControlCenter();
    expect(controlCenter.auditLogs).toHaveLength(1);
    expect(controlCenter.auditLogs[0].action).toBe("SUBSCRIPTION_MANUAL_ADJUSTMENT");
    expect(controlCenter.subscriptions.find((s) => s.businessId === biz.businessId)?.planId).toBe(
      "SCALE"
    );

    const anyTx = await SubscriptionTransaction.findOne({}).lean();
    if (anyTx) {
      const adminInvRes = await adminSubInvoiceGet(
        new Request(`http://localhost:3000/api/admin/finance/subscription-invoice/${anyTx._id.toString()}`),
        { params: Promise.resolve({ transactionId: anyTx._id.toString() }) }
      );
      expect(adminInvRes.status).toBe(200);
    }
  });
});
