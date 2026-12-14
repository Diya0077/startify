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
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error("AI response did not contain a valid JSON object.");
  }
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
    `You are Startify's Senior Brand & Web Architect designing a conversion-focused website for "${params.businessName}" (Industry: ${params.industryName}).`,
    "Return ONLY valid JSON matching the Startify LayoutTree v2 schema (no markdown fences, no commentary):",
    "SCHEMA:",
    `{ "schemaVersion": 2, "rootId": "root", "nodes": {`,
    `  "root": { "id": "root", "kind": "container", "label": "Page Root", "settings": { "display": "flex", "flexDirection": "column", "gridColumns": 1, "gap": "lg", "padding": "none", "justifyContent": "start", "alignItems": "stretch", "wrap": false }, "children": ["w-hero", "grid-highlights", "w-services", "w-pricing", "w-testimonials", "w-faqs", "w-cta", "w-contact"] },`,
    `  "w-hero": { "id": "w-hero", "kind": "widget", "widgetType": "hero", "label": "Hero Banner", "settings": { "heading": "...", "subheadline": "...", "buttonText": "Get Started", "buttonHref": "#contact" } },`,
    `  "grid-highlights": { "id": "grid-highlights", "kind": "container", "label": "Highlights Grid", "settings": { "display": "grid", "flexDirection": "column", "gridColumns": 3, "gap": "md", "padding": "none", "justifyContent": "start", "alignItems": "stretch", "wrap": false }, "children": ["card-1", "card-2", "card-3"] },`,
    `  "card-1": { "id": "card-1", "kind": "widget", "widgetType": "text", "label": "Feature Card 1", "settings": { "heading": "...", "body": "...", "padding": "md", "borderRadius": "xl" } }`,
    `} }`,
    `CRITICAL CONTENT & STYLING RULES:`,
    `- NEVER leave "heading", "subheadline", or "body" empty on hero, heading, text, about, cta, or pricing widgets — always write crisp, authentic copy tailored specifically to "${params.businessName}".`,
    `- ALWAYS use exact Startify settings keys: "heading", "subheadline", "body", "buttonText", "buttonHref", "pricingPlans" (NEVER invent keys like "title", "content", or "description" instead of "heading"/"body").`,
    `- Prefer high-impact built-in Startify sections ("hero", "about", "services", "courses", "pricing", "gallery", "testimonials", "faqs", "booking", "payment", "cta", "contact") combined with 2-column or 3-column grid containers of styled "text" feature cards.`,
    `- spacing enums ("padding", "margin", "gap"): ONLY "none" | "sm" | "md" | "lg" (NEVER "xl" or px values).`,
    `- borderRadius: ONLY "none" | "md" | "xl" | "2xl"; fontSize: ONLY "sm" | "md" | "lg" | "xl" | "2xl"; align: ONLY "left" | "center" | "right".`,
    `- buttonSize: ONLY "sm" | "md" | "lg" | "xl"; buttonVariant: ONLY "solid" | "outline" | "ghost".`,
    `- container display: "flex" | "grid"; flexDirection: "row" | "column"; gridColumns: 1 | 2 | 3 | 4; justifyContent: "start" | "center" | "between" | "end"; alignItems: "stretch" | "start" | "center" | "end".`,
    `- allowed widgetType: "hero" | "about" | "services" | "courses" | "gallery" | "testimonials" | "faqs" | "contact" | "heading" | "text" | "image" | "button" | "cta" | "divider" | "spacer" | "video" | "pricing" | "booking" | "payment" | "social".`,
    params.mode === "edit"
      ? "Modify the provided currentLayoutTree according to the user's request while preserving existing unrelated nodes, styling, and IDs."
      : "Generate a complete, polished multi-section landing page layout tailored to the business.",
  ].join("\n");

  const userPrompt =
    params.mode === "edit" && params.currentLayoutTree
      ? `Current LayoutTree:\n${JSON.stringify(params.currentLayoutTree)}\n\nRequested change: ${params.prompt}`
      : `Create a website layout for: ${params.prompt}`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const result = await generateText({
        model: google(process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"),
        system: systemPrompt,
        prompt: userPrompt,
        maxOutputTokens: 6000,
        abortSignal: AbortSignal.timeout(45000),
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
