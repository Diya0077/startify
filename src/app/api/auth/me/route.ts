import { z } from "zod";
import { getAuthenticatedSession } from "@/server/auth/session";
import { resolveTenantContext } from "@/server/auth/tenant";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { updateUserProfile } from "@/server/services/auth.service";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  avatar: z.string().trim().max(500).optional(),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) {
      throw new AppError("UNAUTHORIZED", "Not authenticated.", 401);
    }
    const tenant = await resolveTenantContext();
    return ok(
      {
        user: auth.user,
        activeWorkspace: tenant?.business ?? null,
        role: tenant?.role ?? null,
        planId: tenant?.planId ?? null,
        workspaces: tenant?.workspaces ?? [],
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/auth/me", requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const auth = await getAuthenticatedSession();
    if (!auth) {
      throw new AppError("UNAUTHORIZED", "Not authenticated.", 401);
    }
    const body = await request.json();
    const parsed = updateProfileSchema.parse(body);
    const user = await updateUserProfile(auth.userId, parsed);
    return ok({ user }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/auth/me", requestId);
  }
}
