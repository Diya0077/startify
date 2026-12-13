import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { convertLeadToCustomer } from "@/server/services/crm.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("crm:write");
    const { id } = await context.params;
    const result = await convertLeadToCustomer(ctx.businessId, id, ctx.userId);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/leads/[id]/convert", requestId);
  }
}
