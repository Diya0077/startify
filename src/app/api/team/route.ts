import { requireTenantContext } from "@/server/auth/tenant";
import { handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { listWorkspaceTeam } from "@/server/services/workspace.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("team:read");
    const data = await listWorkspaceTeam(ctx.businessId);
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/team", requestId);
  }
}
