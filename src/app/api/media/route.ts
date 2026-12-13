import type { NextRequest } from "next/server";
import { registerMediaAssetSchema } from "@/lib/validators/growth";
import { requireTenantContext } from "@/server/auth/tenant";
import type { AssetCategory } from "@/server/models";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { listMediaAssets, registerMediaAsset } from "@/server/services/media.service";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("media:read");
    const category = request.nextUrl.searchParams.get("category") as AssetCategory | null;
    const data = await listMediaAssets(ctx.businessId, category ?? undefined);
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/media", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("media:write");
    const body = await request.json();
    const parsed = registerMediaAssetSchema.parse(body);

    const asset = await registerMediaAsset({
      businessId: ctx.businessId,
      userId: ctx.userId,
      ...parsed,
    });

    return ok({ asset }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/media", requestId);
  }
}
