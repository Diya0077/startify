import { aiGenerateSchema } from "@/lib/validators/growth";
import { requireTenantContext } from "@/server/auth/tenant";
import { generateBusinessAiCopy } from "@/server/integrations/gemini";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { checkRateLimit } from "@/server/security/rate-limit";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("ai:use");

    const rl = checkRateLimit(`ai:${ctx.businessId}`, 15, 60 * 1000);
    if (!rl.allowed) {
      throw new AppError("RATE_LIMITED", "AI rate limit reached. Please wait a minute.", 429);
    }

    const body = await request.json();
    const parsed = aiGenerateSchema.parse(body);

    const result = await generateBusinessAiCopy({
      businessId: ctx.businessId,
      userId: ctx.userId,
      businessName: ctx.business.name,
      industryName: ctx.industryConfig.name,
      feature: parsed.feature,
      prompt: parsed.prompt,
      tone: parsed.tone,
      targetLanguage: parsed.targetLanguage,
    });

    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/ai/generate", requestId);
  }
}
