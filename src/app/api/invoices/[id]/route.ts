import { updateInvoiceSchema } from "@/lib/validators/billing";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  deleteDraftInvoice,
  getInvoiceById,
  updateInvoice,
} from "@/server/services/billing.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("invoices:read");
    const { id } = await context.params;
    const data = await getInvoiceById(ctx.businessId, id);
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/invoices/[id]", requestId);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("invoices:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateInvoiceSchema.parse(body);
    const invoice = await updateInvoice(ctx.businessId, id, ctx.userId, parsed);
    return ok({ invoice }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/invoices/[id]", requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("invoices:write");
    const { id } = await context.params;
    const result = await deleteDraftInvoice(ctx.businessId, id);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/invoices/[id]", requestId);
  }
}
