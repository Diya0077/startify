import fs from "node:fs";
import path from "node:path";
import nodemailer from "nodemailer";
import { render } from "@react-email/components";
import type { ReactElement } from "react";
import { getDefaultFromAddress, getResendClient } from "./resend";

let gmailTransporter: nodemailer.Transporter | null = null;

export function isGmailSmtpConfigured(): boolean {
  return Boolean(
    process.env.GMAIL_USER &&
      process.env.GMAIL_APP_PASSWORD &&
      process.env.GMAIL_USER.trim().length > 0 &&
      process.env.GMAIL_APP_PASSWORD.trim().length > 0
  );
}

export function getGmailTransporter(): nodemailer.Transporter | null {
  if (!isGmailSmtpConfigured()) return null;
  if (!gmailTransporter) {
    gmailTransporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.GMAIL_USER!.trim(),
        pass: process.env.GMAIL_APP_PASSWORD!.trim(),
      },
    });
  }
  return gmailTransporter;
}

export function getAdminContactRecipient(): string | null {
  return (
    process.env.ADMIN_CONTACT_EMAIL?.trim() ||
    process.env.GMAIL_USER?.trim() ||
    null
  );
}

export async function renderEmailTemplate(element: ReactElement): Promise<string> {
  return render(element);
}

export async function deliverEmail(params: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<{ status: "SENT" | "SKIPPED" | "FAILED"; error?: string }> {
  const logoPath = path.join(process.cwd(), "public", "logo.png");
  const needsLogo = params.html.includes("cid:startify-logo") && fs.existsSync(logoPath);

  // 1. Prefer Gmail App Password via Nodemailer as requested
  const transporter = getGmailTransporter();
  if (transporter) {
    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM || `Startify <${process.env.GMAIL_USER!.trim()}>`,
        to: params.to,
        subject: params.subject,
        html: params.html,
        ...(needsLogo
          ? {
              attachments: [
                {
                  filename: "logo.png",
                  path: logoPath,
                  cid: "startify-logo",
                },
              ],
            }
          : {}),
        ...(params.replyTo ? { replyTo: params.replyTo } : {}),
      });
      return { status: "SENT" };
    } catch (err) {
      return {
        status: "FAILED",
        error: err instanceof Error ? err.message : "Gmail SMTP send error",
      };
    }
  }

  // 2. Fallback to Resend if configured
  const resend = getResendClient();
  if (resend) {
    try {
      const res = await resend.emails.send({
        from: getDefaultFromAddress(),
        to: params.to,
        subject: params.subject,
        html: params.html,
        ...(needsLogo
          ? {
              attachments: [
                {
                  filename: "logo.png",
                  content: fs.readFileSync(logoPath),
                  contentId: "startify-logo",
                },
              ],
            }
          : {}),
        ...(params.replyTo ? { replyTo: params.replyTo } : {}),
      });
      if (res.error) {
        return { status: "FAILED", error: res.error.message };
      }
      return { status: "SENT" };
    } catch (err) {
      return {
        status: "FAILED",
        error: err instanceof Error ? err.message : "Resend send error",
      };
    }
  }

  return { status: "SKIPPED" };
}
