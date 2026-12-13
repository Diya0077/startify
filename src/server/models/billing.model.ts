import { Schema, model, models, type Document, type Model, type Types } from "mongoose";
import { PLAN_IDS, type PlanId, type BillingInterval } from "@/lib/constants/plans";
import type { GstType } from "@/lib/money";

export const INVOICE_STATUSES = [
  "DRAFT",
  "SENT",
  "PARTIALLY_PAID",
  "PAID",
  "OVERDUE",
  "CANCELLED",
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export interface IInvoiceItem {
  serviceId?: Types.ObjectId;
  name: string;
  description?: string;
  quantity: number;
  unitPriceMinor: number;
  taxRateBps: number;
  lineSubtotalMinor: number;
  taxAmountMinor: number;
  totalMinor: number;
}

export interface IInvoice extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  customerId: Types.ObjectId;
  bookingId?: Types.ObjectId;
  invoiceNumber: string;
  status: InvoiceStatus;
  currency: string;
  gstType: GstType;
  issueDate: Date;
  dueDate: Date;
  businessSnapshot: {
    name: string;
    legalName?: string;
    gstin?: string;
    email?: string;
    phone?: string;
    address?: string;
  };
  customerSnapshot: {
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    gstin?: string;
  };
  items: IInvoiceItem[];
  discountMinor: number;
  subtotalMinor: number;
  taxTotalMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  totalMinor: number;
  amountPaidMinor: number;
  balanceDueMinor: number;
  notes?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceItemSchema = new Schema<IInvoiceItem>(
  {
    serviceId: { type: Schema.Types.ObjectId, ref: "Service" },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 400 },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceMinor: { type: Number, required: true, min: 0 },
    taxRateBps: { type: Number, required: true, min: 0, max: 10000 },
    lineSubtotalMinor: { type: Number, required: true, min: 0 },
    taxAmountMinor: { type: Number, required: true, min: 0 },
    totalMinor: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const InvoiceSchema = new Schema<IInvoice>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking" },
    invoiceNumber: { type: String, required: true, trim: true, maxlength: 40 },
    status: { type: String, enum: INVOICE_STATUSES, default: "DRAFT" },
    currency: { type: String, default: "INR" },
    gstType: { type: String, enum: ["INTRA_STATE", "INTER_STATE", "NONE"], default: "INTRA_STATE" },
    issueDate: { type: Date, required: true, default: Date.now },
    dueDate: { type: Date, required: true },
    businessSnapshot: {
      name: { type: String, required: true },
      legalName: { type: String },
      gstin: { type: String },
      email: { type: String },
      phone: { type: String },
      address: { type: String },
    },
    customerSnapshot: {
      name: { type: String, required: true },
      email: { type: String },
      phone: { type: String },
      address: { type: String },
      gstin: { type: String },
    },
    items: { type: [InvoiceItemSchema], required: true },
    discountMinor: { type: Number, default: 0, min: 0 },
    subtotalMinor: { type: Number, required: true, min: 0 },
    taxTotalMinor: { type: Number, required: true, min: 0 },
    cgstMinor: { type: Number, default: 0, min: 0 },
    sgstMinor: { type: Number, default: 0, min: 0 },
    igstMinor: { type: Number, default: 0, min: 0 },
    totalMinor: { type: Number, required: true, min: 0 },
    amountPaidMinor: { type: Number, default: 0, min: 0 },
    balanceDueMinor: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true, maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

InvoiceSchema.index({ businessId: 1, invoiceNumber: 1 }, { unique: true });
InvoiceSchema.index({ businessId: 1, status: 1, createdAt: -1 });
InvoiceSchema.index({ businessId: 1, customerId: 1, createdAt: -1 });

export const Invoice: Model<IInvoice> =
  models.Invoice || model<IInvoice>("Invoice", InvoiceSchema);

export interface IPayment extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  invoiceId?: Types.ObjectId;
  subscriptionId?: Types.ObjectId;
  flow: "BUSINESS_CUSTOMER" | "SAAS_SUBSCRIPTION";
  amountMinor: number;
  currency: string;
  method: "CASH" | "UPI" | "CARD" | "BANK_TRANSFER" | "RAZORPAY";
  status: "PENDING" | "CAPTURED" | "FAILED" | "REFUNDED";
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySubscriptionId?: string;
  razorpaySignatureVerified?: boolean;
  paidAt?: Date;
  reference?: string;
  notes?: string;
  recordedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", index: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: "Subscription" },
    flow: {
      type: String,
      enum: ["BUSINESS_CUSTOMER", "SAAS_SUBSCRIPTION"],
      required: true,
      default: "BUSINESS_CUSTOMER",
    },
    amountMinor: { type: Number, required: true, min: 1 },
    currency: { type: String, default: "INR" },
    method: {
      type: String,
      enum: ["CASH", "UPI", "CARD", "BANK_TRANSFER", "RAZORPAY"],
      required: true,
    },
    status: {
      type: String,
      enum: ["PENDING", "CAPTURED", "FAILED", "REFUNDED"],
      default: "CAPTURED",
    },
    razorpayOrderId: { type: String },
    razorpayPaymentId: { type: String },
    razorpaySubscriptionId: { type: String },
    razorpaySignatureVerified: { type: Boolean, default: false },
    paidAt: { type: Date, default: Date.now },
    reference: { type: String, trim: true, maxlength: 120 },
    notes: { type: String, trim: true, maxlength: 500 },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

PaymentSchema.index({ businessId: 1, flow: 1, createdAt: -1 });
PaymentSchema.index({ razorpayPaymentId: 1 }, { unique: true, sparse: true });

export const Payment: Model<IPayment> =
  models.Payment || model<IPayment>("Payment", PaymentSchema);

export interface ISubscription extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  planId: PlanId;
  billingInterval: BillingInterval;
  status: "ACTIVE" | "TRIALING" | "PAST_DUE" | "CANCELLED" | "PENDING";
  razorpayCustomerId?: string;
  razorpaySubscriptionId?: string;
  razorpayPlanId?: string;
  lastOrderId?: string;
  lastPaymentId?: string;
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
  cancelAtPeriodEnd: boolean;
  cancelledAt?: Date;
  customLimits?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, unique: true },
    planId: { type: String, enum: PLAN_IDS, default: "FREE", required: true },
    billingInterval: { type: String, enum: ["MONTHLY", "YEARLY"], default: "MONTHLY" },
    status: {
      type: String,
      enum: ["ACTIVE", "TRIALING", "PAST_DUE", "CANCELLED", "PENDING"],
      default: "ACTIVE",
    },
    razorpayCustomerId: { type: String },
    razorpaySubscriptionId: { type: String, sparse: true },
    razorpayPlanId: { type: String },
    lastOrderId: { type: String },
    lastPaymentId: { type: String },
    currentPeriodStart: { type: Date },
    currentPeriodEnd: { type: Date },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    cancelledAt: { type: Date },
    customLimits: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

export const Subscription: Model<ISubscription> =
  models.Subscription || model<ISubscription>("Subscription", SubscriptionSchema);

export interface IWebhookEvent extends Document {
  _id: Types.ObjectId;
  provider: "RAZORPAY";
  eventId: string;
  eventType: string;
  payloadHash: string;
  status: "PROCESSED" | "IGNORED" | "FAILED";
  processedAt: Date;
  createdAt: Date;
}

const WebhookEventSchema = new Schema<IWebhookEvent>(
  {
    provider: { type: String, enum: ["RAZORPAY"], required: true, default: "RAZORPAY" },
    eventId: { type: String, required: true, unique: true },
    eventType: { type: String, required: true },
    payloadHash: { type: String, required: true },
    status: { type: String, enum: ["PROCESSED", "IGNORED", "FAILED"], default: "PROCESSED" },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const WebhookEvent: Model<IWebhookEvent> =
  models.WebhookEvent || model<IWebhookEvent>("WebhookEvent", WebhookEventSchema);
