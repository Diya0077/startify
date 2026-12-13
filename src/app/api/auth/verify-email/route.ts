import { z } from "zod";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { verifyEmailByToken } from "@/server/services/auth.service";

const verifySchema = z.object({
  token: z.string().min(16, "Invalid verification token"),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const body = await request.json();
    const { token } = verifySchema.parse(body);
    const result = await verifyEmailByToken(token);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/auth/verify-email", requestId);
  }
}
