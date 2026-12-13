import { updateWebsitePageSchema } from "@/lib/validators/growth";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { deleteWebsitePage, updateWebsitePage } from "@/server/services/website.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ pageId: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const { pageId } = await context.params;
    const body = await request.json();
    const parsed = updateWebsitePageSchema.parse(body);
    const page = await updateWebsitePage(ctx.businessId, ctx.userId, pageId, parsed);
    return ok({ page }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/pages/[pageId]", requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ pageId: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const { pageId } = await context.params;
    const result = await deleteWebsitePage(ctx.businessId, ctx.userId, pageId);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/pages/[pageId]", requestId);
  }
}
