import { publicContactSchema } from "@/lib/validators/growth";
import { connectDB } from "@/server/db/mongoose";
import { SalesContactEmail } from "@/server/emails/SalesContactEmail";
import { renderEmailTemplate } from "@/server/integrations/mailer";
import { Business, Lead, Website } from "@/server/models";
import { AppError, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";
import { createLead } from "@/server/services/crm.service";
import {
  createInAppNotification,
  sendTransactionalEmail,
} from "@/server/services/notification.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const requestId = createRequestId();
  try {
    const ip = getClientIp(request.headers);
    const { slug } = await context.params;
    const rl = checkRateLimit(`site-contact:${slug}:${ip}`, 5, 10 * 60 * 1000);
    if (!rl.allowed) {
      throw new AppError("RATE_LIMITED", "Too many inquiries sent. Please wait a few minutes.", 429);
    }

    const body = await request.json();
    const parsed = publicContactSchema.parse(body);

    if (parsed.websiteHoneypot && parsed.websiteHoneypot.length > 0) {
      return ok({ submitted: true }, 200, requestId);
    }

    if (!parsed.email && !parsed.phone) {
      throw new AppError("VALIDATION_ERROR", "Please provide either an email or phone number.", 400);
    }

    await connectDB();
    const website = await Website.findOne({ slug: slug.toLowerCase(), status: "PUBLISHED" })
      .select("businessId")
      .lean();

    if (!website) {
      throw new AppError("NOT_FOUND", "Website not found.", 404);
    }

    const lead = await createLead(website.businessId.toString(), undefined, {
      name: parsed.name,
      email: parsed.email || undefined,
      phone: parsed.phone || undefined,
      source: "WEBSITE",
      status: "NEW",
      notes: parsed.message,
    });

    await createInAppNotification({
      businessId: website.businessId.toString(),
      type: "WEBSITE_LEAD",
      subject: `New website inquiry from ${parsed.name}`,
    });

    const totalLeads = await Lead.countDocuments({ businessId: website.businessId });
    let emailNotified = false;
    const business = await Business.findById(website.businessId).select("name email").lean();
    if (business?.email && totalLeads > 15) {
      const html = await renderEmailTemplate(
        SalesContactEmail({
          senderName: parsed.name,
          senderEmail: parsed.email || parsed.phone || "No email provided",
          subject: `New Microsite Lead for ${business.name} (${totalLeads} total leads)`,
          message: `${parsed.message}\n\nPhone: ${parsed.phone || "-"}`,
          sourceLabel: `Public Microsite (/site/${slug})`,
        })
      );
      await sendTransactionalEmail({
        businessId: website.businessId.toString(),
        to: business.email,
        type: "SALES_CONTACT",
        subject: `New Lead from ${parsed.name} on ${business.name}`,
        html,
        replyTo: parsed.email || undefined,
      });
      emailNotified = true;
    }

    return ok({ submitted: true, leadId: lead.id, totalLeads, emailNotified }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/public/site/[slug]/contact", requestId);
  }
}
