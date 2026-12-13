import { updateStaffSchema } from "@/lib/validators/operations";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { deleteStaff, updateStaff } from "@/server/services/operations.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("team:manage");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateStaffSchema.parse(body);
    const staff = await updateStaff(ctx.businessId, id, parsed);
    return ok({ staff }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/staff/[id]", requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("team:manage");
    const { id } = await context.params;
    const result = await deleteStaff(ctx.businessId, id);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/staff/[id]", requestId);
  }
}
