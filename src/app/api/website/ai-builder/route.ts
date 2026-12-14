import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { layoutTreeSchema, migrateAndValidateLayoutTree } from "@/lib/validators/page-schema";
import { generateOrEditWebsiteLayout } from "@/server/services/ai-website-builder.service";
import { Business } from "@/server/models";
import { connectDB } from "@/server/db/mongoose";

const aiBuilderRequestSchema = z.object({
  mode: z.enum(["generate", "edit"]).default("generate"),
  prompt: z.string().trim().min(5).max(1500),
  currentLayoutTree: z
    .preprocess(
      (val) => (val && typeof val === "object" ? migrateAndValidateLayoutTree(val) : val),
      layoutTreeSchema
    )
    .optional(),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const body = await request.json();
    const parsed = aiBuilderRequestSchema.parse(body);

    await connectDB();
    const business = await Business.findById(ctx.businessId).select("name industry").lean();

    const result = await generateOrEditWebsiteLayout({
      businessId: ctx.businessId,
      userId: ctx.userId,
      businessName: business?.name ?? "My Business",
      industryName: business?.industry ?? "general",
      prompt: parsed.prompt,
      mode: parsed.mode,
      currentLayoutTree: parsed.currentLayoutTree,
    });

    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/ai-builder", requestId);
  }
}
