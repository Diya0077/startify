import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { inspectExternalVideoUrl } from "@/server/services/video-integration.service";

const inspectSchema = z.object({
  provider: z
    .enum(["YOUTUBE", "VIMEO", "GOOGLE_DRIVE", "DROPBOX", "IMAGEKIT", "MP4", "NONE"])
    .optional(),
  url: z.string().trim().min(5).max(1000),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("services:read");
    const body = await request.json();
    const parsed = inspectSchema.parse(body);

    const inspection = await inspectExternalVideoUrl({
      businessId: ctx.businessId,
      provider: parsed.provider,
      url: parsed.url,
    });

    return ok({ inspection }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/video/inspect", requestId);
  }
}
