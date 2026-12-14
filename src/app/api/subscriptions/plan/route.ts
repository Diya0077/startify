import { z } from "zod";
import { PLAN_IDS } from "@/lib/constants/plans";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { changeSubscriptionPlan } from "@/server/services/subscription.service";

const changePlanSchema = z.object({
  targetPlanId: z.enum(PLAN_IDS).refine((p) => p !== "ENTERPRISE", {
    message: "Contact Startify sales for Enterprise changes.",
  }),
  billingInterval: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("billing:manage");
    const body = await request.json();
    const parsed = changePlanSchema.parse(body);

    const result = await changeSubscriptionPlan({
      businessId: ctx.businessId,
      actorId: ctx.userId,
      targetPlanId: parsed.targetPlanId,
      billingInterval: parsed.billingInterval,
    });
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/subscriptions/plan", requestId);
  }
}
