import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  removeCustomDomain,
  setPrimaryCustomDomain,
  verifyCustomDomain,
} from "@/server/services/domain.service";

const patchDomainSchema = z.object({
  action: z.enum(["verify", "set_primary"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ domainId: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const { domainId } = await context.params;
    const body = await request.json();
    const { action } = patchDomainSchema.parse(body);

    const updated =
      action === "verify"
        ? await verifyCustomDomain(ctx.businessId, ctx.userId, domainId)
        : await setPrimaryCustomDomain(ctx.businessId, ctx.userId, domainId);

    return ok({ domain: updated }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/domains/[domainId]", requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ domainId: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const { domainId } = await context.params;
    const result = await removeCustomDomain(ctx.businessId, ctx.userId, domainId);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/domains/[domainId]", requestId);
  }
}
