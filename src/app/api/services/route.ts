import { createServiceSchema } from "@/lib/validators/operations";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { createService, listServices } from "@/server/services/operations.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("services:read");
    const items = await listServices(ctx.businessId);
    return ok({ items }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/services", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("services:write");
    const body = await request.json();
    const parsed = createServiceSchema.parse(body);
    const service = await createService(ctx.businessId, parsed);
    return ok({ service }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/services", requestId);
  }
}
