import { changePasswordSchema } from "@/lib/validators/auth";
import { getAuthenticatedSession } from "@/server/auth/session";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { changeUserPassword } from "@/server/services/auth.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const auth = await getAuthenticatedSession();
    if (!auth) throw new AppError("UNAUTHORIZED", "Authentication required.", 401);

    const body = await request.json();
    const { currentPassword, newPassword } = changePasswordSchema.parse(body);
    const result = await changeUserPassword(auth.userId, currentPassword, newPassword);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/auth/change-password", requestId);
  }
}
