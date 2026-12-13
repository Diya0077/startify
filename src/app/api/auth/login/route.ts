import { loginSchema } from "@/lib/validators/auth";
import { getRequestClientMeta, setSessionCookies } from "@/server/auth/session";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { loginUser } from "@/server/services/auth.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request.headers);
    const rl = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      throw new AppError("RATE_LIMITED", "Too many login attempts. Please wait a few minutes.", 429);
    }

    const body = await request.json();
    const parsed = loginSchema.parse(body);
    const meta = await getRequestClientMeta();

    const result = await loginUser({
      ...parsed,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await setSessionCookies(
      result.session.jwt,
      result.session.expiresAt,
      result.activeBusinessId
    );

    return ok(
      {
        user: result.user,
        workspaces: result.workspaces,
        activeBusinessId: result.activeBusinessId,
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/auth/login", requestId);
  }
}
