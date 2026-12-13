import { inviteMemberSchema } from "@/lib/validators/auth";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { inviteTeamMember } from "@/server/services/workspace.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("team:manage");
    const body = await request.json();
    const parsed = inviteMemberSchema.parse(body);

    const invitation = await inviteTeamMember({
      businessId: ctx.businessId,
      businessName: ctx.business.name,
      actorId: ctx.userId,
      email: parsed.email,
      role: parsed.role as "ADMIN" | "MANAGER" | "STAFF",
      permissions: parsed.permissions,
    });

    return ok({ invitation }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/team/invite", requestId);
  }
}
