import { resetPasswordSchema } from "@/lib/validators/auth";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { resetPasswordWithToken } from "@/server/services/auth.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const body = await request.json();
    const { token, password } = resetPasswordSchema.parse(body);
    const result = await resetPasswordWithToken(token, password);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/auth/reset-password", requestId);
  }
}
