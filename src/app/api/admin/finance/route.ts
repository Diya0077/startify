import { z } from "zod";
import { PLAN_IDS } from "@/lib/constants/plans";
import { getAuthenticatedSession, getRequestClientMeta } from "@/server/auth/session";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  adminPerformFinanceAction,
  getAdminFinanceControlCenter,
} from "@/server/services/admin-finance.service";

const adminFinanceActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_creator_selling"),
    businessId: z.string().min(1),
    enabled: z.boolean(),
    reason: z.string().trim().min(3).max(500),
  }),
  z.object({
    action: z.literal("adjust_subscription"),
    businessId: z.string().min(1),
    planId: z.enum(PLAN_IDS),
    billingInterval: z.enum(["MONTHLY", "YEARLY"]),
    status: z.enum(["ACTIVE", "TRIALING", "PAST_DUE", "CANCELLED", "HALTED"]),
    extendDays: z.number().int().min(0).max(3650).optional(),
    reason: z.string().trim().min(3).max(500),
  }),
  z.object({
    action: z.literal("update_payout_account_status"),
    businessId: z.string().min(1),
    status: z.enum(["ACTIVE", "KYC_PENDING", "UNDER_REVIEW", "REJECTED", "RESTRICTED"]),
    reason: z.string().trim().min(3).max(500),
  }),
  z.object({
    action: z.literal("reconcile_transfers"),
    businessId: z.string().optional(),
    reason: z.string().trim().min(3).max(500),
  }),
  z.object({
    action: z.literal("transition_transfer_test"),
    providerTransferId: z.string().min(1),
    targetStatus: z.enum(["SETTLED", "FAILED", "REVERSED"]),
    reason: z.string().trim().min(3).max(500),
  }),
  z.object({
    action: z.literal("issue_refund"),
    category: z.enum(["SAAS_SUBSCRIPTION", "LMS_MARKETPLACE", "BUSINESS_PAYMENT"]),
    businessId: z.string().min(1),
    sourcePaymentId: z.string().min(1),
    amountMinor: z.number().int().positive().optional(),
    reason: z.string().trim().min(3).max(500),
  }),
  z.object({
    action: z.literal("resolve_dispute"),
    providerDisputeId: z.string().min(1),
    sourcePaymentId: z.string().min(1),
    amountMinor: z.number().int().positive(),
    status: z.enum(["UNDER_REVIEW", "WON", "LOST", "CLOSED"]),
    reason: z.string().trim().min(3).max(500),
  }),
]);

export async function GET() {
  const requestId = createRequestId();
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
    if (!auth.user.isPlatformAdmin) {
      throw new AppError("FORBIDDEN", "Authorized finance administrator access required.", 403);
    }

    const data = await getAdminFinanceControlCenter();
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/admin/finance", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const auth = await getAuthenticatedSession();
    if (!auth) throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
    if (!auth.user.isPlatformAdmin) {
      throw new AppError("FORBIDDEN", "Authorized finance administrator access required.", 403);
    }

    const body = await request.json();
    const parsed = adminFinanceActionSchema.parse(body);
    const meta = await getRequestClientMeta();

    const result = await adminPerformFinanceAction({
      actorId: auth.userId,
      actorEmail: auth.user.email,
      ipAddress: meta.ipAddress,
      body: parsed,
    });

    return ok({ result }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/admin/finance", requestId);
  }
}
