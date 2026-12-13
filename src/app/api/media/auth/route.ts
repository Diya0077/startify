import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { ASSET_CATEGORIES } from "@/server/models";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { checkRateLimit } from "@/server/security/rate-limit";
import { getUploadAuthForBusiness } from "@/server/services/media.service";

const authRequestSchema = z.object({
  category: z.enum(ASSET_CATEGORIES).default("gallery"),
  mimeType: z.string().min(1),
  fileSize: z.number().int().positive(),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("media:write");

    const rl = checkRateLimit(`media-auth:${ctx.businessId}`, 30, 60 * 1000);
    if (!rl.allowed) {
      throw new AppError("RATE_LIMITED", "Upload rate limit reached. Try again in a minute.", 429);
    }

    const body = await request.json();
    const parsed = authRequestSchema.parse(body);

    const authParams = await getUploadAuthForBusiness({
      businessId: ctx.businessId,
      category: parsed.category,
      mimeType: parsed.mimeType,
      fileSize: parsed.fileSize,
    });

    return ok(authParams, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/media/auth", requestId);
  }
}
