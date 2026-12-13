import { updateLeadSchema } from "@/lib/validators/crm";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { deleteLead, updateLead } from "@/server/services/crm.service";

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
    const parsed = updateLeadSchema.parse(body);
    const lead = await updateLead(ctx.businessId, id, ctx.userId, parsed);
    return ok({ lead }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/leads/[id]", requestId);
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
    const result = await deleteLead(ctx.businessId, id);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/leads/[id]", requestId);
  }
}
