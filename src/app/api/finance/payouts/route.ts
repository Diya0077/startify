import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  createCreatorPayout,
  getCreatorFinanceDashboard,
} from "@/server/services/marketplace-finance.service";

const createPayoutSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("payments:read");
    const data = await getCreatorFinanceDashboard(ctx.businessId);
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/finance/payouts", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("billing:manage");
    const body = await request.json().catch(() => ({}));
    const parsed = createPayoutSchema.parse(body);
    const idempotencyKey =
      parsed.idempotencyKey || `payout-${ctx.businessId}-${Date.now()}`;

    const result = await createCreatorPayout({
      businessId: ctx.businessId,
      actorId: ctx.userId,
      idempotencyKey,
    });
    return ok(result, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/finance/payouts", requestId);
  }
}
