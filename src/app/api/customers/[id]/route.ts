import { updateCustomerSchema } from "@/lib/validators/crm";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { deleteCustomer, getCustomerDetail, updateCustomer } from "@/server/services/crm.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("crm:read");
    const { id } = await context.params;
    const detail = await getCustomerDetail(ctx.businessId, id);
    return ok(detail, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/customers/[id]", requestId);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("crm:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateCustomerSchema.parse(body);
    const customer = await updateCustomer(ctx.businessId, id, ctx.userId, parsed);
    return ok({ customer }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/customers/[id]", requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("crm:delete");
    const { id } = await context.params;
    const result = await deleteCustomer(ctx.businessId, id, ctx.userId);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/customers/[id]", requestId);
  }
}
