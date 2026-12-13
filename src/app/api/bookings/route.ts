import type { NextRequest } from "next/server";
import { createBookingSchema } from "@/lib/validators/operations";
import { requireTenantContext } from "@/server/auth/tenant";
import type { BookingStatus } from "@/server/models";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { createBooking, listBookings } from "@/server/services/operations.service";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("bookings:read");
    const sp = request.nextUrl.searchParams;
    const fromParam = sp.get("from");
    const toParam = sp.get("to");
    const data = await listBookings({
      businessId: ctx.businessId,
      from: fromParam ? new Date(fromParam) : undefined,
      to: toParam ? new Date(toParam) : undefined,
      status: (sp.get("status") as BookingStatus) || undefined,
      staffId: sp.get("staffId") || undefined,
      page: Number(sp.get("page") ?? 1),
      limit: Number(sp.get("limit") ?? 50),
    });
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/bookings", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("bookings:write");
    const body = await request.json();
    const parsed = createBookingSchema.parse(body);
    const booking = await createBooking(ctx.businessId, ctx.userId, parsed);
    return ok({ booking }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/bookings", requestId);
  }
}
