import { getAuthenticatedSession } from "@/server/auth/session";
import { SubscriptionTransaction } from "@/server/models";
import { AppError, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { getSubscriptionInvoiceDetails } from "@/server/services/subscription.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ transactionId: string }> }
) {
  const requestId = createRequestId();
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
    if (!auth.user.isPlatformAdmin) {
      throw new AppError("FORBIDDEN", "Authorized finance administrator access required.", 403);
    }

    const { transactionId } = await context.params;
    const tx = await SubscriptionTransaction.findById(transactionId).select("businessId").lean();
    if (!tx) {
      throw new AppError("NOT_FOUND", "Subscription transaction not found.", 404);
    }

    const invoice = await getSubscriptionInvoiceDetails(tx.businessId.toString(), transactionId);
    return ok({ invoice }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/admin/finance/subscription-invoice/[transactionId]", requestId);
  }
}
