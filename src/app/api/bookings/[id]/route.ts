import { updateBookingSchema } from "@/lib/validators/operations";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { updateBooking } from "@/server/services/operations.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("bookings:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateBookingSchema.parse(body);
    const booking = await updateBooking(ctx.businessId, id, ctx.userId, parsed);
    return ok({ booking }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/bookings/[id]", requestId);
  }
}
