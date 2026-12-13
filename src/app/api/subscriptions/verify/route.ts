import { verifyRazorpayPaymentSchema } from "@/lib/validators/billing";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { verifyAndActivateSubscription } from "@/server/services/subscription.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("billing:manage");
    const body = await request.json();
    const parsed = verifyRazorpayPaymentSchema.parse(body);

    const result = await verifyAndActivateSubscription({
      businessId: ctx.businessId,
      actorId: ctx.userId,
      userEmail: ctx.user.email,
      ...parsed,
    });

    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/subscriptions/verify", requestId);
  }
}
