import mongoose from "mongoose";
import { connectDB, isDatabaseConfigured } from "@/server/db/mongoose";
import { isGeminiConfigured } from "@/server/integrations/gemini";
import { isImageKitConfigured } from "@/server/integrations/imagekit";
import { isGmailSmtpConfigured } from "@/server/integrations/mailer";
import { isRazorpayConfigured } from "@/server/integrations/razorpay";
import { isResendConfigured } from "@/server/integrations/resend";
import { ok } from "@/server/security/http";

export async function GET() {
  let dbStatus: "connected" | "disconnected" | "not_configured" = "not_configured";

  if (isDatabaseConfigured()) {
    try {
      await connectDB();
      dbStatus = mongoose.connection.readyState === 1 ? "connected" : "disconnected";
    } catch {
      dbStatus = "disconnected";
    }
  }

  return ok({
    service: "startify",
    status: "ok",
    timestamp: new Date().toISOString(),
    database: dbStatus,
    integrations: {
      razorpay: isRazorpayConfigured(),
      imagekit: isImageKitConfigured(),
      gemini: isGeminiConfigured(),
      gmailSmtp: isGmailSmtpConfigured(),
      resend: isResendConfigured(),
      googleOAuth: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    },
  });
}
