import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  disconnectCreatorVideoIntegration,
  listCreatorVideoIntegrations,
  saveCreatorImageKitIntegration,
} from "@/server/services/video-integration.service";

const imageKitSchema = z.object({
  provider: z.literal("IMAGEKIT"),
  urlEndpoint: z.string().trim().url().max(500),
  publicKey: z.string().trim().min(4).max(200),
  privateKey: z.string().trim().min(4).max(200).optional(),
  accountLabel: z.string().trim().max(160).optional(),
});

const disconnectSchema = z.object({
  provider: z.enum(["YOUTUBE", "VIMEO", "GOOGLE_DRIVE", "DROPBOX", "IMAGEKIT"]),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("services:read");
    const integrations = await listCreatorVideoIntegrations(ctx.businessId);
    return ok({ integrations }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/video-integrations", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("services:write");
    const body = await request.json();
    const parsed = imageKitSchema.parse(body);

    const integration = await saveCreatorImageKitIntegration({
      businessId: ctx.businessId,
      actorId: ctx.userId,
      urlEndpoint: parsed.urlEndpoint,
      publicKey: parsed.publicKey,
      privateKey: parsed.privateKey,
      accountLabel: parsed.accountLabel,
    });
    return ok({ integration }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/video-integrations", requestId);
  }
}

export async function DELETE(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("services:write");
    const body = await request.json();
    const parsed = disconnectSchema.parse(body);
    const res = await disconnectCreatorVideoIntegration(ctx.businessId, ctx.userId, parsed.provider);
    return ok(res, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/video-integrations", requestId);
  }
}
