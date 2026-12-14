import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import { deliverEmail, type EmailAttachmentInput } from "@/server/integrations/mailer";
import { Notification } from "@/server/models";
import { logInfo, logWarn } from "@/server/security/logger";

export interface SendEmailInput {
  businessId?: string;
  userId?: string;
  type: string;
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  idempotencyKey?: string;
  attachments?: EmailAttachmentInput[];
}

export async function sendTransactionalEmail(input: SendEmailInput): Promise<{
  status: "SENT" | "SKIPPED" | "FAILED" | "DUPLICATE";
}> {
  await connectDB();

  if (input.idempotencyKey) {
    const existing = await Notification.findOne({ idempotencyKey: input.idempotencyKey })
      .select("_id status")
      .lean();
    if (existing) {
      return { status: "DUPLICATE" };
    }
  }

  const delivery = await deliverEmail({
    to: input.to,
    subject: input.subject,
    html: input.html,
    replyTo: input.replyTo,
    attachments: input.attachments,
  });

  if (delivery.status === "FAILED") {
    logWarn("Email delivery failed", { type: input.type, errorCode: delivery.error });
  } else if (delivery.status === "SKIPPED") {
    logInfo("Email skipped (Gmail SMTP / Resend not configured)", { type: input.type });
  }

  try {
    await Notification.create({
      businessId:
        input.businessId && Types.ObjectId.isValid(input.businessId)
          ? new Types.ObjectId(input.businessId)
          : undefined,
      userId:
        input.userId && Types.ObjectId.isValid(input.userId)
          ? new Types.ObjectId(input.userId)
          : undefined,
      channel: "EMAIL",
      type: input.type,
      recipient: input.to,
      subject: input.subject,
      status: delivery.status,
      idempotencyKey: input.idempotencyKey,
      error: delivery.error,
    });
  } catch {
    // Ignore duplicate idempotency race
  }

  return { status: delivery.status };
}

export async function createInAppNotification(params: {
  businessId: string;
  userId?: string;
  type: string;
  subject: string;
  recipient?: string;
}): Promise<void> {
  await connectDB();
  await Notification.create({
    businessId: new Types.ObjectId(params.businessId),
    userId: params.userId ? new Types.ObjectId(params.userId) : undefined,
    channel: "IN_APP",
    type: params.type,
    recipient: params.recipient ?? "workspace",
    subject: params.subject,
    status: "SENT",
  });
}
