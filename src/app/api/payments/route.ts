import type { NextRequest } from "next/server";
import { recordPaymentSchema } from "@/lib/validators/billing";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { listPayments, recordCustomerPayment } from "@/server/services/billing.service";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("payments:read");
    const sp = request.nextUrl.searchParams;
    const flow = sp.get("flow") as "BUSINESS_CUSTOMER" | "SAAS_SUBSCRIPTION" | null;
    const data = await listPayments({
      businessId: ctx.businessId,
      flow: flow ?? undefined,
      page: Number(sp.get("page") ?? 1),
      limit: Number(sp.get("limit") ?? 20),
    });
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/payments", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("payments:write");
    const body = await request.json();
    const parsed = recordPaymentSchema.parse(body);
    const result = await recordCustomerPayment(ctx.businessId, ctx.userId, parsed);
    return ok(result, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/payments", requestId);
  }
}
