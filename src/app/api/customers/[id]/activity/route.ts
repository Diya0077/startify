import { createActivitySchema } from "@/lib/validators/crm";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { addCustomerActivity } from "@/server/services/crm.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("crm:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = createActivitySchema.parse(body);

    const activity = await addCustomerActivity({
      businessId: ctx.businessId,
      customerId: id,
      actorId: ctx.userId,
      type: parsed.type === "NOTE" || parsed.type === "CALL" || parsed.type === "EMAIL" || parsed.type === "STATUS_CHANGE" ? parsed.type : "NOTE",
      title: parsed.title,
      description: parsed.description,
    });

    return ok({ activity }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/customers/[id]/activity", requestId);
  }
}
