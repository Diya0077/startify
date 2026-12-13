import { forgotPasswordSchema } from "@/lib/validators/auth";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { requestPasswordReset } from "@/server/services/auth.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request.headers);
    const rl = checkRateLimit(`forgot:${ip}`, 8, 15 * 60 * 1000);
    if (!rl.allowed) {
      throw new AppError("RATE_LIMITED", "Too many password reset requests.", 429);
    }

    const body = await request.json();
    const { email } = forgotPasswordSchema.parse(body);
    const result = await requestPasswordReset(email);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/auth/forgot-password", requestId);
  }
}
