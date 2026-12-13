import { revalidatePath } from "next/cache";
import { updateWebsiteSchema } from "@/lib/validators/growth";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { getWorkspaceWebsite, updateWorkspaceWebsite } from "@/server/services/website.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("website:read");
    const data = await getWorkspaceWebsite(ctx.businessId);
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website", requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const body = await request.json();
    const parsed = updateWebsiteSchema.parse(body);

    const website = await updateWorkspaceWebsite(ctx.businessId, ctx.userId, parsed);
    if (website.status === "PUBLISHED") {
      revalidatePath(`/site/${website.slug}`);
    }
    return ok({ website }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website", requestId);
  }
}
