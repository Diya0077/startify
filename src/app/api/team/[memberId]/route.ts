import { updateMemberSchema } from "@/lib/validators/auth";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { removeTeamMember, updateTeamMember } from "@/server/services/workspace.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ memberId: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("team:manage");
    const { memberId } = await context.params;
    const body = await request.json();
    const parsed = updateMemberSchema.parse(body);

    const member = await updateTeamMember(ctx.businessId, memberId, ctx.userId, parsed);
    return ok({ member }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/team/[memberId]", requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ memberId: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("team:manage");
    const { memberId } = await context.params;
    const result = await removeTeamMember(ctx.businessId, memberId, ctx.userId);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/team/[memberId]", requestId);
  }
}
