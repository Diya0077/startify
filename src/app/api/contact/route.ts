import { z } from "zod";
import { connectDB } from "@/server/db/mongoose";
import { SalesContactEmail } from "@/server/emails/SalesContactEmail";
import {
  deliverEmail,
  getAdminContactRecipient,
  renderEmailTemplate,
} from "@/server/integrations/mailer";
import { ContactSubmission } from "@/server/models";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(140),
  email: z.string().trim().email("Valid email is required"),
  subject: z.string().trim().min(2, "Subject is required").max(200),
  message: z.string().trim().min(5, "Please enter a message").max(4000),
  honeypot: z.string().max(0).optional(),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request.headers);
    const rl = checkRateLimit(`contact:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      throw new AppError("RATE_LIMITED", "Too many messages sent. Please try again later.", 429);
    }

    const body = await request.json();
    const parsed = contactSchema.parse(body);
    if (parsed.honeypot && parsed.honeypot.length > 0) {
      return ok({ sent: true }, 200, requestId);
    }

    await connectDB();

    const saved = await ContactSubmission.create({
      name: parsed.name,
      email: parsed.email,
      subject: parsed.subject,
      message: parsed.message,
      ipAddress: ip,
      emailStatus: "SKIPPED",
      isRead: false,
    });

    const unreadCount = await ContactSubmission.countDocuments({ isRead: false });
    const recipient = getAdminContactRecipient();
    let emailStatus: "SENT" | "SKIPPED" | "FAILED" = "SKIPPED";

    if (recipient && unreadCount >= 10) {
      const html = await renderEmailTemplate(
        SalesContactEmail({
          senderName: parsed.name,
          senderEmail: parsed.email,
          subject: `[${unreadCount} Unread Messages] ${parsed.subject}`,
          message: `You have ${unreadCount} unread messages in the Admin Dashboard.\n\nLatest message:\n${parsed.message}`,
          sourceLabel: "Startify Admin Alert (10+ Unread Messages)",
        })
      );

      const delivery = await deliverEmail({
        to: recipient,
        subject: `[Startify Admin] ${unreadCount} Unread Contact Messages`,
        html,
        replyTo: parsed.email,
      });
      emailStatus = delivery.status;
      await ContactSubmission.findByIdAndUpdate(saved._id, { emailStatus });
    }

    return ok({ sent: true, id: saved._id.toString(), emailStatus }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/contact", requestId);
  }
}
