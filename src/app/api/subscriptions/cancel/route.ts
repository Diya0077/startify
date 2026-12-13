import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { cancelBusinessSubscription } from "@/server/services/subscription.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("billing:manage");
    const result = await cancelBusinessSubscription(ctx.businessId, ctx.userId);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/subscriptions/cancel", requestId);
  }
}
