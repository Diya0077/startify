import { createWebsitePageSchema } from "@/lib/validators/growth";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { createWebsitePage, listWebsitePages } from "@/server/services/website.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("website:read");
    const pages = await listWebsitePages(ctx.businessId);
    return ok({ pages }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/pages", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const body = await request.json();
    const parsed = createWebsitePageSchema.parse(body);
    const page = await createWebsitePage(ctx.businessId, ctx.userId, parsed);
    return ok({ page }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/pages", requestId);
  }
}
