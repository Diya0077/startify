import { z } from "zod";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { verifyEmailByOtp } from "@/server/services/auth.service";

const otpSchema = z.object({
  email: z.string().trim().email(),
  otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code"),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const body = await request.json();
    const { email, otp } = otpSchema.parse(body);
    const result = await verifyEmailByOtp(email, otp);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/auth/verify-otp", requestId);
  }
}
