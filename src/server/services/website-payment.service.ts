import crypto from "node:crypto";
import Razorpay from "razorpay";
import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import {
  Website,
  WebsitePaymentConfig,
  WebsitePaymentTransaction,
} from "@/server/models";
import { AppError } from "@/server/security/http";
import { recordAuditLog } from "@/server/services/audit.service";

function getEncryptionKey(): Buffer {
  const secret = process.env.AUTH_JWT_SECRET || process.env.NEXTAUTH_SECRET || "startify-dev-secret-key-32bytes!";
  return crypto.createHash("sha256").update(secret).digest();
}

function encryptText(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

function decryptText(payload: string): string {
  const [ivHex, tagHex, dataHex] = payload.split(":");
  if (!ivHex || !tagHex || !dataHex) return "";
  const decipher = crypto.createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
}

export function buildUpiUri(params: {
  upiId: string;
  payeeName: string;
  amountInr?: number;
  transactionRef?: string;
  note?: string;
}): string {
  const query = new URLSearchParams({
    pa: params.upiId,
    pn: params.payeeName,
    cu: "INR",
  });
  if (typeof params.amountInr === "number" && params.amountInr > 0) {
    query.set("am", params.amountInr.toFixed(2));
  }
  if (params.transactionRef) {
    query.set("tr", params.transactionRef);
  }
  if (params.note) {
    query.set("tn", params.note);
  }
  return `upi://pay?${query.toString()}`;
}

export async function getWebsitePaymentConfig(businessId: string) {
  await connectDB();
  const doc = await WebsitePaymentConfig.findOne({
    businessId: new Types.ObjectId(businessId),
  }).lean();

  if (!doc) {
    return {
      upi: { enabled: false, upiId: "", payeeName: "", instructions: "" },
      upiQr: { enabled: false, qrImageUrl: "", dynamicQrEnabled: true },
      razorpay: { enabled: false, keyId: "", linkedAccountId: "", hasSecret: false },
    };
  }

  return {
    upi: doc.upi,
    upiQr: doc.upiQr,
    razorpay: {
      enabled: doc.razorpay?.enabled ?? false,
      keyId: doc.razorpay?.keyId ?? "",
      linkedAccountId: doc.razorpay?.linkedAccountId ?? "",
      hasSecret: Boolean(doc.razorpay?.keyId),
    },
  };
}

export async function updateWebsitePaymentConfig(
  businessId: string,
  actorId: string,
  input: {
    upi?: { enabled?: boolean; upiId?: string; payeeName?: string; instructions?: string };
    upiQr?: { enabled?: boolean; qrImageUrl?: string; dynamicQrEnabled?: boolean };
    razorpay?: {
      enabled?: boolean;
      keyId?: string;
      keySecret?: string;
      webhookSecret?: string;
      linkedAccountId?: string;
    };
  }
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  let doc = await WebsitePaymentConfig.findOne({ businessId: bId }).select(
    "+razorpay.keySecretEncrypted +razorpay.webhookSecretEncrypted"
  );

  if (!doc) {
    doc = new WebsitePaymentConfig({ businessId: bId });
  }

  if (input.upi) {
    doc.upi = {
      enabled: input.upi.enabled ?? doc.upi?.enabled ?? false,
      upiId: input.upi.upiId ?? doc.upi?.upiId,
      payeeName: input.upi.payeeName ?? doc.upi?.payeeName,
      instructions: input.upi.instructions ?? doc.upi?.instructions,
    };
  }

  if (input.upiQr) {
    doc.upiQr = {
      enabled: input.upiQr.enabled ?? doc.upiQr?.enabled ?? false,
      qrImageUrl: input.upiQr.qrImageUrl ?? doc.upiQr?.qrImageUrl,
      dynamicQrEnabled: input.upiQr.dynamicQrEnabled ?? doc.upiQr?.dynamicQrEnabled ?? true,
    };
  }

  if (input.razorpay) {
    doc.razorpay = {
      enabled: input.razorpay.enabled ?? doc.razorpay?.enabled ?? false,
      keyId: input.razorpay.keyId ?? doc.razorpay?.keyId,
      linkedAccountId: input.razorpay.linkedAccountId ?? doc.razorpay?.linkedAccountId,
      keySecretEncrypted: input.razorpay.keySecret
        ? encryptText(input.razorpay.keySecret)
        : doc.razorpay?.keySecretEncrypted,
      webhookSecretEncrypted: input.razorpay.webhookSecret
        ? encryptText(input.razorpay.webhookSecret)
        : doc.razorpay?.webhookSecretEncrypted,
    };
  }

  await doc.save();

  await recordAuditLog({
    businessId,
    actorId,
    action: "website.payment_config.updated",
    resourceType: "WebsitePaymentConfig",
    resourceId: doc._id.toString(),
  });

  return getWebsitePaymentConfig(businessId);
}

export async function getPublicWebsitePaymentMethods(slug: string) {
  await connectDB();
  const website = await Website.findOne({ slug: slug.toLowerCase(), status: "PUBLISHED" })
    .select("businessId branding.businessName")
    .lean();

  if (!website) {
    throw new AppError("NOT_FOUND", "Published website not found.", 404);
  }

  const config = await WebsitePaymentConfig.findOne({ businessId: website.businessId }).lean();
  if (!config) {
    return { upi: null, upiQr: null, razorpay: null };
  }

  return {
    upi:
      config.upi?.enabled && config.upi.upiId
        ? {
            upiId: config.upi.upiId,
            payeeName: config.upi.payeeName || website.branding.businessName,
            instructions: config.upi.instructions || "",
          }
        : null,
    upiQr:
      config.upiQr?.enabled && (config.upiQr.qrImageUrl || config.upi?.upiId)
        ? {
            qrImageUrl: config.upiQr.qrImageUrl || "",
            dynamicQrEnabled: config.upiQr.dynamicQrEnabled ?? true,
            upiId: config.upi?.upiId || "",
            payeeName: config.upi?.payeeName || website.branding.businessName,
          }
        : null,
    razorpay:
      config.razorpay?.enabled && config.razorpay.keyId
        ? {
            keyId: config.razorpay.keyId,
          }
        : null,
  };
}

export async function createPublicUpiPendingPayment(
  slug: string,
  input: {
    method: "UPI_LINK" | "UPI_QR";
    amountMinor: number;
    upiTransactionRef: string;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    note?: string;
  }
) {
  await connectDB();
  const website = await Website.findOne({ slug: slug.toLowerCase(), status: "PUBLISHED" })
    .select("businessId slug")
    .lean();
  if (!website) {
    throw new AppError("NOT_FOUND", "Published website not found.", 404);
  }

  const referenceId = `UPI-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;

  const tx = await WebsitePaymentTransaction.create({
    businessId: website.businessId,
    websiteSlug: website.slug,
    method: input.method,
    amountMinor: input.amountMinor,
    currency: "INR",
    referenceId,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    note: input.note,
    upiTransactionRef: input.upiTransactionRef,
    status: "PENDING_VERIFICATION",
  });

  return { ...tx.toObject(), id: tx._id.toString() };
}

export async function verifyBusinessPaymentTransaction(
  businessId: string,
  actorId: string,
  transactionId: string,
  status: "PAID" | "FAILED"
) {
  await connectDB();
  const tx = await WebsitePaymentTransaction.findOne({
    _id: new Types.ObjectId(transactionId),
    businessId: new Types.ObjectId(businessId),
  });
  if (!tx) {
    throw new AppError("NOT_FOUND", "Payment transaction not found.", 404);
  }

  tx.status = status;
  tx.verifiedByUserId = new Types.ObjectId(actorId);
  tx.verifiedAt = new Date();
  await tx.save();

  await recordAuditLog({
    businessId,
    actorId,
    action: "website.payment.verified",
    resourceType: "WebsitePaymentTransaction",
    resourceId: tx._id.toString(),
    metadata: { status, referenceId: tx.referenceId },
  });

  return { ...tx.toObject(), id: tx._id.toString() };
}

export async function createPublicRazorpayOrder(
  slug: string,
  input: {
    amountMinor: number;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    note?: string;
  }
) {
  await connectDB();
  const website = await Website.findOne({ slug: slug.toLowerCase(), status: "PUBLISHED" })
    .select("businessId slug")
    .lean();
  if (!website) {
    throw new AppError("NOT_FOUND", "Published website not found.", 404);
  }

  const config = await WebsitePaymentConfig.findOne({ businessId: website.businessId }).select(
    "+razorpay.keySecretEncrypted"
  );
  if (!config?.razorpay?.enabled || !config.razorpay.keyId || !config.razorpay.keySecretEncrypted) {
    throw new AppError("PAYMENT_NOT_CONFIGURED", "Razorpay is not enabled for this business.", 400);
  }

  const keySecret = decryptText(config.razorpay.keySecretEncrypted);
  const client = new Razorpay({ key_id: config.razorpay.keyId, key_secret: keySecret });
  const referenceId = `RZP-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;

  const order = await client.orders.create({
    amount: input.amountMinor,
    currency: "INR",
    receipt: referenceId,
    notes: {
      businessId: website.businessId.toString(),
      websiteSlug: website.slug,
    },
  });

  const tx = await WebsitePaymentTransaction.create({
    businessId: website.businessId,
    websiteSlug: website.slug,
    method: "RAZORPAY",
    amountMinor: input.amountMinor,
    currency: "INR",
    referenceId,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    note: input.note,
    razorpayOrderId: order.id,
    status: "INITIATED",
  });

  return {
    keyId: config.razorpay.keyId,
    orderId: order.id,
    amountMinor: input.amountMinor,
    currency: "INR",
    referenceId,
    transactionId: tx._id.toString(),
  };
}

export async function verifyPublicRazorpayPayment(
  slug: string,
  input: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }
) {
  await connectDB();
  const website = await Website.findOne({ slug: slug.toLowerCase(), status: "PUBLISHED" })
    .select("businessId")
    .lean();
  if (!website) {
    throw new AppError("NOT_FOUND", "Published website not found.", 404);
  }

  const config = await WebsitePaymentConfig.findOne({ businessId: website.businessId }).select(
    "+razorpay.keySecretEncrypted"
  );
  if (!config?.razorpay?.keySecretEncrypted) {
    throw new AppError("PAYMENT_NOT_CONFIGURED", "Razorpay is not configured.", 400);
  }

  const keySecret = decryptText(config.razorpay.keySecretEncrypted);
  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${input.razorpayOrderId}|${input.razorpayPaymentId}`)
    .digest("hex");

  if (expectedSignature !== input.razorpaySignature) {
    throw new AppError("INVALID_SIGNATURE", "Razorpay payment signature verification failed.", 400);
  }

  const tx = await WebsitePaymentTransaction.findOne({
    businessId: website.businessId,
    razorpayOrderId: input.razorpayOrderId,
  });
  if (!tx) {
    throw new AppError("NOT_FOUND", "Payment order not found.", 404);
  }

  if (tx.status !== "PAID") {
    tx.status = "PAID";
    tx.razorpayPaymentId = input.razorpayPaymentId;
    tx.verifiedAt = new Date();
    await tx.save();
  }

  return { ...tx.toObject(), id: tx._id.toString() };
}
