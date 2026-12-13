import { requireTenantContext } from "@/server/auth/tenant";
import { handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { getSubscriptionOverview } from "@/server/services/subscription.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("workspace:read");
    const data = await getSubscriptionOverview(ctx.businessId);
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/subscriptions", requestId);
  }
}
