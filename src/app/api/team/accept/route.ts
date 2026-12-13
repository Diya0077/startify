import { z } from "zod";
import { getAuthenticatedSession, setActiveWorkspaceCookie } from "@/server/auth/session";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { acceptTeamInvitation } from "@/server/services/workspace.service";

const acceptSchema = z.object({ token: z.string().min(16) });

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const auth = await getAuthenticatedSession();
    if (!auth) throw new AppError("UNAUTHORIZED", "Sign in to accept this invitation.", 401);

    const body = await request.json();
    const { token } = acceptSchema.parse(body);
    const result = await acceptTeamInvitation(auth.userId, token);
    await setActiveWorkspaceCookie(result.businessId);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/team/accept", requestId);
  }
}
