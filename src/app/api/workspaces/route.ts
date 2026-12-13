import { createWorkspaceSchema } from "@/lib/validators/auth";
import { getAuthenticatedSession, setActiveWorkspaceCookie } from "@/server/auth/session";
import { getUserWorkspaces } from "@/server/auth/tenant";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { createBusinessWorkspace } from "@/server/services/workspace.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
    const workspaces = await getUserWorkspaces(auth.userId);
    return ok({ workspaces }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/workspaces", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const auth = await getAuthenticatedSession();
    if (!auth) throw new AppError("UNAUTHORIZED", "Authentication required.", 401);

    const body = await request.json();
    const parsed = createWorkspaceSchema.parse(body);

    const workspace = await createBusinessWorkspace({
      userId: auth.userId,
      sessionId: auth.sessionId,
      name: parsed.name,
      slug: parsed.slug,
      industry: parsed.industry,
      description: parsed.description,
      email: parsed.email || undefined,
      phone: parsed.phone,
      address: parsed.address,
      logo: parsed.logo || undefined,
      timezone: parsed.timezone,
      currency: parsed.currency,
    });

    await setActiveWorkspaceCookie(workspace.businessId);
    return ok({ workspace }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/workspaces", requestId);
  }
}
