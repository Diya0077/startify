import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { deleteMediaAsset } from "@/server/services/media.service";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("media:write");
    const { id } = await context.params;
    const result = await deleteMediaAsset(ctx.businessId, id, ctx.userId);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/media/[id]", requestId);
  }
}
