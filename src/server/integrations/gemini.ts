import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import { AiUsage } from "@/server/models";
import { AppError } from "@/server/security/http";
import { assertPlanLimit } from "@/server/services/entitlement.service";

export type AiFeature =
  | "website_copy"
  | "business_description"
  | "service_description"
  | "social_caption"
  | "whatsapp_draft"
  | "review_reply"
  | "translation"
  | "marketing_suggestion";

export function isGeminiConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_GENERATIVE_AI_API_KEY &&
      process.env.GOOGLE_GENERATIVE_AI_API_KEY.trim().length > 0
  );
}

const FEATURE_SYSTEM_PROMPTS: Record<AiFeature, string> = {
  website_copy:
    "Write concise, high-converting website hero & about copy for a local service business. Return plain text without markdown clutter.",
  business_description:
    "Write a trustworthy, clear business overview paragraph suitable for a company profile and SEO.",
  service_description:
    "Write an inviting, customer-benefit-focused service description in 2-3 crisp sentences.",
  social_caption:
    "Write an engaging social media post caption with 3-5 relevant hashtags.",
  whatsapp_draft:
    "Write a polite, concise WhatsApp customer message under 90 words.",
  review_reply:
    "Write a warm, professional reply to a customer review.",
  translation:
    "Translate the provided business text accurately while preserving tone and clarity.",
  marketing_suggestion:
    "Provide 3 practical, actionable local-business promotion ideas tailored to the brief.",
};

export async function generateBusinessAiCopy(params: {
  businessId: string;
  userId: string;
  businessName: string;
  industryName: string;
  feature: AiFeature;
  prompt: string;
  tone: string;
  targetLanguage?: string;
}) {
  await connectDB();
  await assertPlanLimit(params.businessId, "ai");

  if (!isGeminiConfigured()) {
    throw new AppError(
      "AI_NOT_CONFIGURED",
      "Google Gemini API key (GOOGLE_GENERATIVE_AI_API_KEY) is not configured. Add it to enable live AI generation.",
      503
    );
  }

  const systemInstruction = [
    `You are Startify Growth Assistant helping "${params.businessName}" (${params.industryName}).`,
    FEATURE_SYSTEM_PROMPTS[params.feature],
    `Tone: ${params.tone}.`,
    params.targetLanguage ? `Target language: ${params.targetLanguage}.` : "",
    "Never invent prices, addresses, or legal guarantees not present in the brief.",
  ]
    .filter(Boolean)
    .join(" ");

  const result = await generateText({
    model: google(process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"),
    system: systemInstruction,
    prompt: params.prompt,
    maxOutputTokens: 450,
    abortSignal: AbortSignal.timeout(20000),
  });

  const monthKey = new Date().toISOString().slice(0, 7);
  const inputTokens = result.usage?.inputTokens ?? 0;
  const outputTokens = result.usage?.outputTokens ?? 0;
  const totalTokens = inputTokens + outputTokens;

  await AiUsage.create({
    businessId: new Types.ObjectId(params.businessId),
    userId: new Types.ObjectId(params.userId),
    monthKey,
    feature: params.feature,
    promptTokens: inputTokens,
    completionTokens: outputTokens,
    totalTokens,
  });

  return {
    text: result.text.trim(),
    usage: {
      inputTokens,
      outputTokens,
      totalTokens,
    },
  };
}
