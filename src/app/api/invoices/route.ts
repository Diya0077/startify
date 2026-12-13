import type { NextRequest } from "next/server";
import { createInvoiceSchema } from "@/lib/validators/billing";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { createInvoice, listInvoices } from "@/server/services/billing.service";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("invoices:read");
    const sp = request.nextUrl.searchParams;
    const data = await listInvoices({
      businessId: ctx.businessId,
      status: sp.get("status") ?? undefined,
      page: Number(sp.get("page") ?? 1),
      limit: Number(sp.get("limit") ?? 20),
    });
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/invoices", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("invoices:write");
    const body = await request.json();
    const parsed = createInvoiceSchema.parse(body);
    const invoice = await createInvoice(ctx.businessId, ctx.userId, parsed);
    return ok({ invoice }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/invoices", requestId);
  }
}
