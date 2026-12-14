import { Schema, model, models, type Document, type Model, type Types } from "mongoose";

export interface IWebsitePaymentConfig extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  upi: {
    enabled: boolean;
    upiId?: string;
    payeeName?: string;
    instructions?: string;
  };
  upiQr: {
    enabled: boolean;
    qrImageUrl?: string;
    dynamicQrEnabled: boolean;
  };
  razorpay: {
    enabled: boolean;
    keyId?: string;
    keySecretEncrypted?: string;
    webhookSecretEncrypted?: string;
    linkedAccountId?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const WebsitePaymentConfigSchema = new Schema<IWebsitePaymentConfig>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, unique: true },
    upi: {
      enabled: { type: Boolean, default: false },
      upiId: { type: String, trim: true, maxlength: 120 },
      payeeName: { type: String, trim: true, maxlength: 120 },
      instructions: { type: String, trim: true, maxlength: 400 },
    },
    upiQr: {
      enabled: { type: Boolean, default: false },
      qrImageUrl: { type: String, trim: true, maxlength: 1000 },
      dynamicQrEnabled: { type: Boolean, default: true },
    },
    razorpay: {
      enabled: { type: Boolean, default: false },
      keyId: { type: String, trim: true, maxlength: 120 },
      keySecretEncrypted: { type: String, select: false },
      webhookSecretEncrypted: { type: String, select: false },
      linkedAccountId: { type: String, trim: true, maxlength: 120 },
    },
  },
  { timestamps: true }
);

export interface IWebsitePaymentTransaction extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  websiteSlug: string;
  method: "UPI_LINK" | "UPI_QR" | "RAZORPAY";
  amountMinor: number;
  currency: "INR";
  referenceId: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  note?: string;
  status: "PENDING_VERIFICATION" | "INITIATED" | "PAID" | "FAILED" | "REFUNDED";
  upiTransactionRef?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  verifiedByUserId?: Types.ObjectId;
  verifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const WebsitePaymentTransactionSchema = new Schema<IWebsitePaymentTransaction>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    websiteSlug: { type: String, required: true, trim: true, lowercase: true },
    method: { type: String, enum: ["UPI_LINK", "UPI_QR", "RAZORPAY"], required: true },
    amountMinor: { type: Number, required: true, min: 100 },
    currency: { type: String, default: "INR" },
    referenceId: { type: String, required: true, unique: true, trim: true },
    customerName: { type: String, trim: true, maxlength: 120 },
    customerEmail: { type: String, trim: true, maxlength: 160 },
    customerPhone: { type: String, trim: true, maxlength: 30 },
    note: { type: String, trim: true, maxlength: 300 },
    status: {
      type: String,
      enum: ["PENDING_VERIFICATION", "INITIATED", "PAID", "FAILED", "REFUNDED"],
      default: "INITIATED",
      index: true,
    },
    upiTransactionRef: { type: String, trim: true, maxlength: 120 },
    razorpayOrderId: { type: String, trim: true, index: true },
    razorpayPaymentId: { type: String, trim: true, index: true },
    verifiedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
    verifiedAt: { type: Date },
  },
  { timestamps: true }
);

WebsitePaymentTransactionSchema.index({ businessId: 1, createdAt: -1 });

export const WebsitePaymentConfig: Model<IWebsitePaymentConfig> =
  (models.WebsitePaymentConfig as Model<IWebsitePaymentConfig>) ||
  model<IWebsitePaymentConfig>("WebsitePaymentConfig", WebsitePaymentConfigSchema);

export const WebsitePaymentTransaction: Model<IWebsitePaymentTransaction> =
  (models.WebsitePaymentTransaction as Model<IWebsitePaymentTransaction>) ||
  model<IWebsitePaymentTransaction>("WebsitePaymentTransaction", WebsitePaymentTransactionSchema);
