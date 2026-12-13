import { registerSchema } from "@/lib/validators/auth";
import { getRequestClientMeta, setSessionCookies } from "@/server/auth/session";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { registerUser } from "@/server/services/auth.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request.headers);
    const rl = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      throw new AppError("RATE_LIMITED", "Too many registration attempts. Please try again later.", 429);
    }

    const body = await request.json();
    const parsed = registerSchema.parse(body);
    const meta = await getRequestClientMeta();

    const result = await registerUser({
      ...parsed,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await setSessionCookies(result.session.jwt, result.session.expiresAt);

    return ok(
      {
        user: result.user,
        verificationTokenDev: result.verificationTokenDev,
        otpDev: result.otpDev,
      },
      201,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/auth/register", requestId);
  }
}
