import { revokeCurrentSession } from "@/server/auth/session";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    await revokeCurrentSession();
    return ok({ loggedOut: true }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/auth/logout", requestId);
  }
}
