import { updateServiceSchema } from "@/lib/validators/operations";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { deleteService, updateService } from "@/server/services/operations.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("services:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateServiceSchema.parse(body);
    const service = await updateService(ctx.businessId, id, parsed);
    return ok({ service }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/services/[id]", requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("services:write");
    const { id } = await context.params;
    const result = await deleteService(ctx.businessId, id);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/services/[id]", requestId);
  }
}
