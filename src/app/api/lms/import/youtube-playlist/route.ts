import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  commitYouTubePlaylistImport,
  previewYouTubePlaylistImport,
} from "@/server/services/video-integration.service";

const importActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("preview"),
    playlistUrl: z.string().trim().min(5).max(1000),
  }),
  z.object({
    action: z.literal("commit"),
    playlistId: z.string().trim().min(5).max(120),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(5).max(5000),
    thumbnailUrl: z.string().trim().max(1000).optional(),
    instructorName: z.string().trim().min(2).max(120),
    category: z.string().trim().max(80).optional(),
    level: z.enum(["Beginner", "Intermediate", "Advanced"]).optional(),
    sections: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(160),
          lessons: z
            .array(
              z.object({
                videoId: z.string().trim().max(120),
                title: z.string().trim().min(1).max(180),
                description: z.string().trim().max(5000).optional(),
                durationMinutes: z.number().int().min(0).max(1200),
                canonicalUrl: z.string().trim().max(1000),
                embedUrl: z.string().trim().max(1000),
                thumbnailUrl: z.string().trim().max(1000).optional(),
                availabilityStatus: z.enum([
                  "AVAILABLE",
                  "UNAVAILABLE",
                  "DELETED",
                  "PRIVATE",
                  "RESTRICTED",
                ]),
                isFreePreview: z.boolean().optional(),
                isVisible: z.boolean().optional(),
              })
            )
            .max(500),
        })
      )
      .min(1)
      .max(50),
  }),
]);

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("services:write");
    const body = await request.json();
    const parsed = importActionSchema.parse(body);

    if (parsed.action === "preview") {
      const preview = await previewYouTubePlaylistImport(ctx.businessId, parsed.playlistUrl);
      return ok({ preview }, 200, requestId);
    }

    const result = await commitYouTubePlaylistImport(ctx.businessId, ctx.userId, parsed);
    return ok(result, result.duplicate ? 200 : 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/import/youtube-playlist", requestId);
  }
}
