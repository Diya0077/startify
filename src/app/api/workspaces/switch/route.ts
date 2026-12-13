import { z } from "zod";
import { getAuthenticatedSession, setActiveWorkspaceCookie } from "@/server/auth/session";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { switchActiveWorkspace } from "@/server/services/workspace.service";

const switchSchema = z.object({
  businessId: z.string().min(1),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const auth = await getAuthenticatedSession();
    if (!auth) throw new AppError("UNAUTHORIZED", "Authentication required.", 401);

    const body = await request.json();
    const { businessId } = switchSchema.parse(body);
    const result = await switchActiveWorkspace(auth.userId, auth.sessionId, businessId);
    await setActiveWorkspaceCookie(result.activeBusinessId);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/workspaces/switch", requestId);
  }
}
