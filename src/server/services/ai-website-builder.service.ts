import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import { AiUsage } from "@/server/models";
import { AppError } from "@/server/security/http";
import { assertPlanLimit } from "@/server/services/entitlement.service";
import { isGeminiConfigured } from "@/server/integrations/gemini";
import {
  migrateAndValidateLayoutTree,
  type ValidatedLayoutTree,
} from "@/lib/validators/page-schema";

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

export async function generateOrEditWebsiteLayout(params: {
  businessId: string;
  userId: string;
  businessName: string;
  industryName: string;
  prompt: string;
  mode: "generate" | "edit";
  currentLayoutTree?: ValidatedLayoutTree;
}): Promise<{ layoutTree: ValidatedLayoutTree; usage: { inputTokens: number; outputTokens: number } }> {
  await connectDB();
  await assertPlanLimit(params.businessId, "ai");

  if (!isGeminiConfigured()) {
    throw new AppError(
      "AI_NOT_CONFIGURED",
      "Google Gemini API key (GOOGLE_GENERATIVE_AI_API_KEY) is not configured.",
      503
    );
  }

  const systemPrompt = [
    `You are Startify's AI Website Architect for "${params.businessName}" (${params.industryName}).`,
    "Return ONLY valid JSON matching the Startify LayoutTree schema:",
    `{ "schemaVersion": 2, "rootId": "root", "nodes": { "root": { "id": "root", "kind": "container", "label": "Page Root", "settings": { "display": "flex", "flexDirection": "column", "gridColumns": 1, "gap": "lg", "padding": "none", "justifyContent": "start", "alignItems": "stretch", "wrap": false }, "children": ["..."] }, ... } }`,
    `Allowed widgetType values: "hero", "about", "services", "gallery", "testimonials", "faqs", "contact", "heading", "text", "image", "button", "cta", "divider", "spacer", "video", "pricing", "booking", "payment", "social".`,
    "Never output HTML, JavaScript, or markdown prose outside the JSON object.",
    params.mode === "edit"
      ? "Modify the provided currentLayoutTree according to the user's request while preserving existing unrelated nodes and IDs."
      : "Generate a complete, high-converting multi-section page layout tailored to the business.",
  ].join("\n");

  const userPrompt =
    params.mode === "edit" && params.currentLayoutTree
      ? `Current LayoutTree:\n${JSON.stringify(params.currentLayoutTree)}\n\nRequested change: ${params.prompt}`
      : `Create a website layout for: ${params.prompt}`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const result = await generateText({
        model: google("gemini-2.5-flash"),
        system: systemPrompt,
        prompt: userPrompt,
        maxOutputTokens: 2500,
        abortSignal: AbortSignal.timeout(30000),
      });

      const parsedJson = extractJsonObject(result.text);
      const validated = migrateAndValidateLayoutTree(parsedJson);

      const inputTokens = result.usage?.inputTokens ?? 0;
      const outputTokens = result.usage?.outputTokens ?? 0;
      const monthKey = new Date().toISOString().slice(0, 7);

      await AiUsage.create({
        businessId: new Types.ObjectId(params.businessId),
        userId: new Types.ObjectId(params.userId),
        monthKey,
        feature: "website_copy",
        promptTokens: inputTokens,
        completionTokens: outputTokens,
        totalTokens: inputTokens + outputTokens,
      });

      return {
        layoutTree: validated,
        usage: { inputTokens, outputTokens },
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw new AppError(
    "AI_GENERATION_FAILED",
    lastError instanceof Error ? lastError.message : "Failed to generate valid website layout.",
    502
  );
}
