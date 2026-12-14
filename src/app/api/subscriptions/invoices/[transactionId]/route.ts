import { requireTenantContext } from "@/server/auth/tenant";
import { handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { getSubscriptionInvoiceDetails } from "@/server/services/subscription.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ transactionId: string }> }
) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("workspace:read");
    const { transactionId } = await context.params;
    const invoice = await getSubscriptionInvoiceDetails(ctx.businessId, transactionId);
    return ok({ invoice }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/subscriptions/invoices/[transactionId]", requestId);
  }
}
