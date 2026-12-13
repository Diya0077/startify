import type { NextRequest } from "next/server";
import { requireTenantContext } from "@/server/auth/tenant";
import { handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  getBusinessAnalytics,
  type AnalyticsRange,
} from "@/server/services/analytics.service";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("analytics:read");
    const sp = request.nextUrl.searchParams;
    const rangeParam = (sp.get("range") || "30d") as AnalyticsRange;
    const validRanges: AnalyticsRange[] = ["today", "7d", "30d", "90d", "custom"];
    const range = validRanges.includes(rangeParam) ? rangeParam : "30d";

    const data = await getBusinessAnalytics({
      businessId: ctx.businessId,
      range,
      from: sp.get("from") ?? undefined,
      to: sp.get("to") ?? undefined,
    });

    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/analytics", requestId);
  }
}
