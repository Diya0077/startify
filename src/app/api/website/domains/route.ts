import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { addCustomDomain, listCustomDomains } from "@/server/services/domain.service";

const addDomainSchema = z.object({
  domain: z.string().trim().min(3).max(253),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("website:read");
    const data = await listCustomDomains(ctx.businessId);
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/domains", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const body = await request.json();
    const { domain } = addDomainSchema.parse(body);
    const created = await addCustomDomain(ctx.businessId, ctx.userId, domain);
    return ok({ domain: created }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/domains", requestId);
  }
}
