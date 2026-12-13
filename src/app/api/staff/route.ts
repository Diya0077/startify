import { createStaffSchema } from "@/lib/validators/operations";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { createStaff, listStaff } from "@/server/services/operations.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("bookings:read");
    const items = await listStaff(ctx.businessId);
    return ok({ items }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/staff", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("team:manage");
    const body = await request.json();
    const parsed = createStaffSchema.parse(body);
    const staff = await createStaff(ctx.businessId, parsed);
    return ok({ staff }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/staff", requestId);
  }
}
