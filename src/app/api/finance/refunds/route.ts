import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { processFinancialRefund } from "@/server/services/marketplace-finance.service";

const refundSchema = z.object({
  category: z.enum(["LMS_MARKETPLACE", "BUSINESS_PAYMENT"]),
  sourcePaymentId: z.string().trim().min(1),
  amountMinor: z.number().int().positive().optional(),
  reason: z.string().trim().min(3).max(400),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("payments:write");
    const body = await request.json();
    const parsed = refundSchema.parse(body);

    const result = await processFinancialRefund({
      category: parsed.category,
      businessId: ctx.businessId,
      sourcePaymentId: parsed.sourcePaymentId,
      amountMinor: parsed.amountMinor,
      reason: parsed.reason,
      actorId: ctx.userId,
      idempotencyKey:
        parsed.idempotencyKey || `refund-${ctx.businessId}-${parsed.sourcePaymentId}-${Date.now()}`,
    });

    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/finance/refunds", requestId);
  }
}
