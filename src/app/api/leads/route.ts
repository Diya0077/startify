import type { NextRequest } from "next/server";
import { createLeadSchema } from "@/lib/validators/crm";
import { requireTenantContext } from "@/server/auth/tenant";
import type { LeadStatus } from "@/server/models";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { createLead, listLeads } from "@/server/services/crm.service";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("crm:read");
    const sp = request.nextUrl.searchParams;
    const statusParam = sp.get("status") as LeadStatus | null;
    const data = await listLeads({
      businessId: ctx.businessId,
      search: sp.get("search") ?? undefined,
      status: statusParam ?? undefined,
      source: sp.get("source") ?? undefined,
      page: Number(sp.get("page") ?? 1),
      limit: Number(sp.get("limit") ?? 50),
    });
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/leads", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("crm:write");
    const body = await request.json();
    const parsed = createLeadSchema.parse(body);
    const lead = await createLead(ctx.businessId, ctx.userId, parsed);
    return ok({ lead }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/leads", requestId);
  }
}
