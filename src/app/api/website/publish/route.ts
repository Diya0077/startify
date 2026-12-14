import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { setWebsitePublicationStatus } from "@/server/services/website.service";

const publishSchema = z.object({
  status: z.enum(["PUBLISHED", "DRAFT"]),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const body = await request.json();
    const { status } = publishSchema.parse(body);

    const website = await setWebsitePublicationStatus(ctx.businessId, ctx.userId, status);
    revalidatePath(`/site/${website.slug}`, "layout");
    return ok({ website }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/publish", requestId);
  }
}
