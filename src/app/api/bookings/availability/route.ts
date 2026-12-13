import type { NextRequest } from "next/server";
import { requireTenantContext } from "@/server/auth/tenant";
import { AppError, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { getAvailableSlots } from "@/server/services/operations.service";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("bookings:read");
    const sp = request.nextUrl.searchParams;
    const date = sp.get("date");
    const serviceId = sp.get("serviceId");
    const staffId = sp.get("staffId") || undefined;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !serviceId) {
      throw new AppError("INVALID_PARAMS", "Valid date (YYYY-MM-DD) and serviceId are required.", 400);
    }

    const result = await getAvailableSlots({
      businessId: ctx.businessId,
      date,
      serviceId,
      staffId,
    });
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/bookings/availability", requestId);
  }
}
