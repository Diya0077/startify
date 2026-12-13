import { createSubscriptionCheckoutSchema } from "@/lib/validators/billing";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { createSubscriptionCheckout } from "@/server/services/subscription.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("billing:manage");
    const body = await request.json();
    const parsed = createSubscriptionCheckoutSchema.parse(body);

    const checkout = await createSubscriptionCheckout({
      businessId: ctx.businessId,
      businessName: ctx.business.name,
      email: ctx.user.email,
      planId: parsed.planId,
      billingInterval: parsed.billingInterval,
    });

    return ok({ checkout }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/subscriptions/checkout", requestId);
  }
}
