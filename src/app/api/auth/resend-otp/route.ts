import { z } from "zod";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { resendVerificationOtp } from "@/server/services/auth.service";

const resendSchema = z.object({
  email: z.string().trim().email(),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request.headers);
    const rl = checkRateLimit(`resend-otp:${ip}`, 5, 10 * 60 * 1000);
    if (!rl.allowed) {
      throw new AppError("RATE_LIMITED", "Please wait a few minutes before requesting another OTP.", 429);
    }
    const body = await request.json();
    const { email } = resendSchema.parse(body);
    const result = await resendVerificationOtp(email);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/auth/resend-otp", requestId);
  }
}
