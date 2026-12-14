import { getAuthenticatedSession } from "@/server/auth/session";
import { AppError, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  checkSubscriptionGracePeriods,
  reconcilePendingTransfers,
} from "@/server/services/marketplace-finance.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;
    const hasValidCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

    if (!hasValidCron) {
      const auth = await getAuthenticatedSession();
      if (!auth || !auth.user.isPlatformAdmin) {
        throw new AppError("UNAUTHORIZED", "Valid CRON_SECRET or platform admin required.", 401);
      }
    }

    const [transfers, subscriptions] = await Promise.all([
      reconcilePendingTransfers(),
      checkSubscriptionGracePeriods(),
    ]);

    return ok({ transfers, subscriptions }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/finance/reconcile", requestId);
  }
}
