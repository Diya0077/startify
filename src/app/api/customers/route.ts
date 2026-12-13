import type { NextRequest } from "next/server";
import { createCustomerSchema } from "@/lib/validators/crm";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { createCustomer, listCustomers } from "@/server/services/crm.service";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("crm:read");
    const sp = request.nextUrl.searchParams;
    const data = await listCustomers({
      businessId: ctx.businessId,
      search: sp.get("search") ?? undefined,
      page: Number(sp.get("page") ?? 1),
      limit: Number(sp.get("limit") ?? 20),
    });
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/customers", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("crm:write");
    const body = await request.json();
    const parsed = createCustomerSchema.parse(body);
    const customer = await createCustomer(ctx.businessId, ctx.userId, parsed);
    return ok({ customer }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/customers", requestId);
  }
}
