import { Schema, model, models, type Document, type Model, type Types } from "mongoose";

export const PAYOUT_ACCOUNT_STATUSES = [
  "NOT_CONNECTED",
  "ONBOARDING_STARTED",
  "KYC_PENDING",
  "UNDER_REVIEW",
  "ACTIVE",
  "REJECTED",
  "RESTRICTED",
] as const;
export type PayoutAccountStatus = (typeof PAYOUT_ACCOUNT_STATUSES)[number];

export interface ICreatorProfile extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  ownerUserId: Types.ObjectId;
  marketplaceSellingEnabled: boolean;
  marketplaceSuspendedReason?: string;
  suspendedAt?: Date;
  suspendedBy?: Types.ObjectId;
  activePayoutAccountId?: Types.ObjectId;
  defaultAgreementId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CreatorProfileSchema = new Schema<ICreatorProfile>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, unique: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    marketplaceSellingEnabled: { type: Boolean, default: true, index: true },
    marketplaceSuspendedReason: { type: String, trim: true, maxlength: 500 },
    suspendedAt: { type: Date },
    suspendedBy: { type: Schema.Types.ObjectId, ref: "User" },
    activePayoutAccountId: { type: Schema.Types.ObjectId, ref: "CreatorPayoutAccount" },
    defaultAgreementId: { type: Schema.Types.ObjectId, ref: "CreatorAgreement" },
  },
  { timestamps: true }
);

export interface ICreatorPayoutAccount extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  ownerUserId: Types.ObjectId;
  provider: "RAZORPAY_ROUTE";
  linkedAccountId?: string;
  stakeholderId?: string;
  productId?: string;
  status: PayoutAccountStatus;
  onboardingUrl?: string;
  maskedAccountNumber?: string;
  ifscPrefix?: string;
  bankName?: string;
  beneficiaryNameMasked?: string;
  businessType?: string;
  isTestMode: boolean;
  lastVerifiedAt?: Date;
  failureReason?: string;
  providerMetadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const CreatorPayoutAccountSchema = new Schema<ICreatorPayoutAccount>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    provider: { type: String, enum: ["RAZORPAY_ROUTE"], default: "RAZORPAY_ROUTE", required: true },
    linkedAccountId: { type: String, trim: true, sparse: true },
    stakeholderId: { type: String, trim: true },
    productId: { type: String, trim: true },
    status: {
      type: String,
      enum: PAYOUT_ACCOUNT_STATUSES,
      default: "NOT_CONNECTED",
      index: true,
    },
    onboardingUrl: { type: String, trim: true, maxlength: 1000 },
    maskedAccountNumber: { type: String, trim: true, maxlength: 32 },
    ifscPrefix: { type: String, trim: true, maxlength: 12 },
    bankName: { type: String, trim: true, maxlength: 120 },
    beneficiaryNameMasked: { type: String, trim: true, maxlength: 120 },
    businessType: { type: String, trim: true, maxlength: 60 },
    isTestMode: { type: Boolean, default: true },
    lastVerifiedAt: { type: Date },
    failureReason: { type: String, trim: true, maxlength: 500 },
    providerMetadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

CreatorPayoutAccountSchema.index({ businessId: 1, provider: 1 }, { unique: true });

export interface ICreatorAgreement extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  version: number;
  creatorShareBps: number; // 8000 = 80.00%
  platformCommissionBps: number; // 2000 = 20.00%
  effectiveFrom: Date;
  active: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CreatorAgreementSchema = new Schema<ICreatorAgreement>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    version: { type: Number, required: true, default: 1, min: 1 },
    creatorShareBps: { type: Number, required: true, default: 8000, min: 0, max: 10000 },
    platformCommissionBps: { type: Number, required: true, default: 2000, min: 0, max: 10000 },
    effectiveFrom: { type: Date, required: true, default: Date.now },
    active: { type: Boolean, default: true, index: true },
    notes: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

CreatorAgreementSchema.index({ businessId: 1, version: -1 });

export interface IMarketplaceOrder extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  courseId: Types.ObjectId;
  learnerUserId: Types.ObjectId;
  agreementId?: Types.ObjectId;
  grossAmountMinor: number;
  creatorShareBps: number;
  platformCommissionBps: number;
  creatorShareMinor: number;
  platformCommissionMinor: number;
  currency: string;
  idempotencyKey: string;
  status: "CREATED" | "PAID" | "FAILED" | "REFUNDED" | "PARTIALLY_REFUNDED" | "DISPUTED";
  createdAt: Date;
  updatedAt: Date;
}

const MarketplaceOrderSchema = new Schema<IMarketplaceOrder>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    learnerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    agreementId: { type: Schema.Types.ObjectId, ref: "CreatorAgreement" },
    grossAmountMinor: { type: Number, required: true, min: 0 },
    creatorShareBps: { type: Number, required: true, default: 8000 },
    platformCommissionBps: { type: Number, required: true, default: 2000 },
    creatorShareMinor: { type: Number, required: true, min: 0 },
    platformCommissionMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR", maxlength: 10 },
    idempotencyKey: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ["CREATED", "PAID", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED", "DISPUTED"],
      default: "CREATED",
      index: true,
    },
  },
  { timestamps: true }
);

MarketplaceOrderSchema.index({ businessId: 1, createdAt: -1 });

export interface IMarketplacePayment extends Document {
  _id: Types.ObjectId;
  orderId: Types.ObjectId;
  businessId: Types.ObjectId;
  courseId: Types.ObjectId;
  learnerUserId: Types.ObjectId;
  provider: "RAZORPAY" | "RAZORPAY_ROUTE";
  providerOrderId: string;
  providerPaymentId?: string;
  routeTransferAttached: boolean;
  isTestMode: boolean;
  grossAmountMinor: number;
  creatorShareMinor: number;
  platformCommissionMinor: number;
  currency: string;
  status: "INITIATED" | "CAPTURED" | "FAILED" | "REFUNDED" | "PARTIALLY_REFUNDED" | "DISPUTED";
  signatureVerified: boolean;
  idempotencyKey: string;
  capturedAt?: Date;
  failureReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const MarketplacePaymentSchema = new Schema<IMarketplacePayment>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "MarketplaceOrder", required: true, index: true },
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    learnerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    provider: { type: String, enum: ["RAZORPAY", "RAZORPAY_ROUTE"], default: "RAZORPAY" },
    providerOrderId: { type: String, required: true, unique: true },
    providerPaymentId: { type: String, sparse: true, unique: true },
    routeTransferAttached: { type: Boolean, default: false },
    isTestMode: { type: Boolean, default: true },
    grossAmountMinor: { type: Number, required: true, min: 0 },
    creatorShareMinor: { type: Number, required: true, min: 0 },
    platformCommissionMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: ["INITIATED", "CAPTURED", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED", "DISPUTED"],
      default: "INITIATED",
      index: true,
    },
    signatureVerified: { type: Boolean, default: false },
    idempotencyKey: { type: String, required: true, unique: true },
    capturedAt: { type: Date },
    failureReason: { type: String, maxlength: 400 },
  },
  { timestamps: true }
);

MarketplacePaymentSchema.index({ businessId: 1, status: 1, createdAt: -1 });

export interface ICreatorEarning extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  orderId: Types.ObjectId;
  paymentId: Types.ObjectId;
  courseId: Types.ObjectId;
  grossAmountMinor: number;
  creatorShareMinor: number;
  platformCommissionMinor: number;
  currency: string;
  status:
    | "PENDING"
    | "ELIGIBLE"
    | "PAYOUT_PROCESSING"
    | "SETTLED"
    | "REVERSED"
    | "NEGATIVE_ADJUSTMENT";
  payoutId?: Types.ObjectId;
  availableAt: Date;
  settledAt?: Date;
  reversedAt?: Date;
  reversalReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CreatorEarningSchema = new Schema<ICreatorEarning>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: "MarketplaceOrder", required: true },
    paymentId: { type: Schema.Types.ObjectId, ref: "MarketplacePayment", required: true, unique: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    grossAmountMinor: { type: Number, required: true, min: 0 },
    creatorShareMinor: { type: Number, required: true },
    platformCommissionMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: ["PENDING", "ELIGIBLE", "PAYOUT_PROCESSING", "SETTLED", "REVERSED", "NEGATIVE_ADJUSTMENT"],
      default: "ELIGIBLE",
      index: true,
    },
    payoutId: { type: Schema.Types.ObjectId, ref: "CreatorPayout", index: true },
    availableAt: { type: Date, default: Date.now },
    settledAt: { type: Date },
    reversedAt: { type: Date },
    reversalReason: { type: String, maxlength: 400 },
  },
  { timestamps: true }
);

CreatorEarningSchema.index({ businessId: 1, status: 1, createdAt: -1 });

export interface IPlatformCommission extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  orderId: Types.ObjectId;
  paymentId: Types.ObjectId;
  courseId: Types.ObjectId;
  grossAmountMinor: number;
  commissionMinor: number;
  commissionBps: number;
  currency: string;
  status: "RECOGNIZED" | "REVERSED" | "ADJUSTED";
  reversedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PlatformCommissionSchema = new Schema<IPlatformCommission>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: "MarketplaceOrder", required: true },
    paymentId: { type: Schema.Types.ObjectId, ref: "MarketplacePayment", required: true, unique: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    grossAmountMinor: { type: Number, required: true, min: 0 },
    commissionMinor: { type: Number, required: true, min: 0 },
    commissionBps: { type: Number, required: true, default: 2000 },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: ["RECOGNIZED", "REVERSED", "ADJUSTED"],
      default: "RECOGNIZED",
      index: true,
    },
    reversedAt: { type: Date },
  },
  { timestamps: true }
);

export const LEDGER_CATEGORIES = [
  "SAAS_SUBSCRIPTION",
  "LMS_MARKETPLACE",
  "BUSINESS_PAYMENT",
  "CREATOR_PAYOUT",
  "REFUND",
  "DISPUTE",
  "ADJUSTMENT",
] as const;
export type LedgerCategory = (typeof LEDGER_CATEGORIES)[number];

export interface IFinancialLedgerEntry extends Document {
  _id: Types.ObjectId;
  businessId?: Types.ObjectId;
  actorId?: Types.ObjectId;
  category: LedgerCategory;
  direction: "CREDIT" | "DEBIT";
  accountType:
    | "PLATFORM_SAAS"
    | "PLATFORM_COMMISSION"
    | "MARKETPLACE_ESCROW"
    | "CREATOR_PAYABLE"
    | "CREATOR_SETTLED"
    | "BUSINESS_DIRECT"
    | "REFUND_LIABILITY"
    | "DISPUTE_HOLD";
  amountMinor: number;
  currency: string;
  referenceType: string;
  referenceId: string;
  idempotencyKey: string;
  reversalOfEntryId?: Types.ObjectId;
  description: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const FinancialLedgerEntrySchema = new Schema<IFinancialLedgerEntry>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", index: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User" },
    category: { type: String, enum: LEDGER_CATEGORIES, required: true, index: true },
    direction: { type: String, enum: ["CREDIT", "DEBIT"], required: true },
    accountType: {
      type: String,
      enum: [
        "PLATFORM_SAAS",
        "PLATFORM_COMMISSION",
        "MARKETPLACE_ESCROW",
        "CREATOR_PAYABLE",
        "CREATOR_SETTLED",
        "BUSINESS_DIRECT",
        "REFUND_LIABILITY",
        "DISPUTE_HOLD",
      ],
      required: true,
      index: true,
    },
    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "Ledger amountMinor must be an integer in paise.",
      },
    },
    currency: { type: String, default: "INR" },
    referenceType: { type: String, required: true, maxlength: 80 },
    referenceId: { type: String, required: true, maxlength: 120 },
    idempotencyKey: { type: String, required: true, unique: true },
    reversalOfEntryId: { type: Schema.Types.ObjectId, ref: "FinancialLedgerEntry" },
    description: { type: String, required: true, maxlength: 400 },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

FinancialLedgerEntrySchema.index({ businessId: 1, category: 1, createdAt: -1 });
FinancialLedgerEntrySchema.index({ referenceType: 1, referenceId: 1 });

// Enforce immutability on financial ledger entries
FinancialLedgerEntrySchema.pre("updateOne", function () {
  throw new Error("FinancialLedgerEntry is immutable; create a reversal entry instead.");
});
FinancialLedgerEntrySchema.pre("findOneAndUpdate", function () {
  throw new Error("FinancialLedgerEntry is immutable; create a reversal entry instead.");
});

export interface ICreatorPayout extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  payoutAccountId: Types.ObjectId;
  provider: "RAZORPAY_ROUTE";
  providerMode: "LIVE_ROUTE" | "TEST_MODE";
  amountMinor: number;
  currency: string;
  status: "QUEUED" | "PROCESSING" | "SETTLED" | "FAILED" | "REVERSED";
  reconciliationStatus: "UNRECONCILED" | "RECONCILED" | "DISCREPANCY";
  earningIds: Types.ObjectId[];
  idempotencyKey: string;
  initiatedBy?: Types.ObjectId;
  initiatedAt: Date;
  settledAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CreatorPayoutSchema = new Schema<ICreatorPayout>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    payoutAccountId: { type: Schema.Types.ObjectId, ref: "CreatorPayoutAccount", required: true },
    provider: { type: String, enum: ["RAZORPAY_ROUTE"], default: "RAZORPAY_ROUTE" },
    providerMode: { type: String, enum: ["LIVE_ROUTE", "TEST_MODE"], default: "TEST_MODE" },
    amountMinor: { type: Number, required: true, min: 100 },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: ["QUEUED", "PROCESSING", "SETTLED", "FAILED", "REVERSED"],
      default: "QUEUED",
      index: true,
    },
    reconciliationStatus: {
      type: String,
      enum: ["UNRECONCILED", "RECONCILED", "DISCREPANCY"],
      default: "UNRECONCILED",
    },
    earningIds: [{ type: Schema.Types.ObjectId, ref: "CreatorEarning" }],
    idempotencyKey: { type: String, required: true, unique: true },
    initiatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    initiatedAt: { type: Date, default: Date.now },
    settledAt: { type: Date },
    failedAt: { type: Date },
    failureReason: { type: String, maxlength: 500 },
  },
  { timestamps: true }
);

CreatorPayoutSchema.index({ businessId: 1, createdAt: -1 });

export interface ITransferRecord extends Document {
  _id: Types.ObjectId;
  payoutId: Types.ObjectId;
  businessId: Types.ObjectId;
  provider: "RAZORPAY_ROUTE";
  providerTransferId?: string;
  providerPaymentId?: string;
  linkedAccountId: string;
  amountMinor: number;
  currency: string;
  status: "CREATED" | "PENDING" | "PROCESSED" | "SETTLED" | "FAILED" | "REVERSED";
  idempotencyKey: string;
  settlementId?: string;
  utr?: string;
  failureReason?: string;
  providerResponse?: Record<string, unknown>;
  statusHistory: Array<{ status: string; at: Date; note?: string }>;
  createdAt: Date;
  updatedAt: Date;
}

const TransferRecordSchema = new Schema<ITransferRecord>(
  {
    payoutId: { type: Schema.Types.ObjectId, ref: "CreatorPayout", required: true, index: true },
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    provider: { type: String, enum: ["RAZORPAY_ROUTE"], default: "RAZORPAY_ROUTE" },
    providerTransferId: { type: String, sparse: true, unique: true },
    providerPaymentId: { type: String },
    linkedAccountId: { type: String, required: true },
    amountMinor: { type: Number, required: true, min: 1 },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: ["CREATED", "PENDING", "PROCESSED", "SETTLED", "FAILED", "REVERSED"],
      default: "CREATED",
      index: true,
    },
    idempotencyKey: { type: String, required: true, unique: true },
    settlementId: { type: String },
    utr: { type: String },
    failureReason: { type: String, maxlength: 500 },
    providerResponse: { type: Schema.Types.Mixed },
    statusHistory: {
      type: [{ status: { type: String, required: true }, at: { type: Date, default: Date.now }, note: String }],
      default: [],
    },
  },
  { timestamps: true }
);

export interface IRefundRecord extends Document {
  _id: Types.ObjectId;
  category: "SAAS_SUBSCRIPTION" | "LMS_MARKETPLACE" | "BUSINESS_PAYMENT";
  businessId: Types.ObjectId;
  sourceOrderId?: string;
  sourcePaymentId: string;
  providerRefundId?: string;
  amountMinor: number;
  creatorReversalMinor: number;
  platformCommissionReversalMinor: number;
  creatorRecoveryMode:
    | "UNSETTLED_DEDUCTED"
    | "NEGATIVE_BALANCE"
    | "ALREADY_SETTLED_MANUAL_RECOVERY"
    | "NOT_APPLICABLE";
  enrollmentRevoked: boolean;
  currency: string;
  status: "INITIATED" | "PROCESSED" | "FAILED";
  reason: string;
  idempotencyKey: string;
  initiatedBy?: Types.ObjectId;
  processedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RefundRecordSchema = new Schema<IRefundRecord>(
  {
    category: {
      type: String,
      enum: ["SAAS_SUBSCRIPTION", "LMS_MARKETPLACE", "BUSINESS_PAYMENT"],
      required: true,
      index: true,
    },
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    sourceOrderId: { type: String },
    sourcePaymentId: { type: String, required: true, index: true },
    providerRefundId: { type: String, sparse: true, unique: true },
    amountMinor: { type: Number, required: true, min: 1 },
    creatorReversalMinor: { type: Number, default: 0, min: 0 },
    platformCommissionReversalMinor: { type: Number, default: 0, min: 0 },
    creatorRecoveryMode: {
      type: String,
      enum: [
        "UNSETTLED_DEDUCTED",
        "NEGATIVE_BALANCE",
        "ALREADY_SETTLED_MANUAL_RECOVERY",
        "NOT_APPLICABLE",
      ],
      default: "NOT_APPLICABLE",
    },
    enrollmentRevoked: { type: Boolean, default: false },
    currency: { type: String, default: "INR" },
    status: { type: String, enum: ["INITIATED", "PROCESSED", "FAILED"], default: "INITIATED" },
    reason: { type: String, required: true, maxlength: 400 },
    idempotencyKey: { type: String, required: true, unique: true },
    initiatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    processedAt: { type: Date },
  },
  { timestamps: true }
);

export interface IDisputeRecord extends Document {
  _id: Types.ObjectId;
  category: "SAAS_SUBSCRIPTION" | "LMS_MARKETPLACE" | "BUSINESS_PAYMENT";
  businessId: Types.ObjectId;
  sourceOrderId?: string;
  sourcePaymentId: string;
  providerDisputeId: string;
  amountMinor: number;
  creatorHoldMinor: number;
  currency: string;
  reasonCode?: string;
  reasonDescription?: string;
  status: "OPEN" | "UNDER_REVIEW" | "WON" | "LOST" | "CLOSED";
  evidenceDueBy?: Date;
  resolutionNotes?: string;
  resolvedBy?: Types.ObjectId;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const DisputeRecordSchema = new Schema<IDisputeRecord>(
  {
    category: {
      type: String,
      enum: ["SAAS_SUBSCRIPTION", "LMS_MARKETPLACE", "BUSINESS_PAYMENT"],
      required: true,
      index: true,
    },
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    sourceOrderId: { type: String },
    sourcePaymentId: { type: String, required: true, index: true },
    providerDisputeId: { type: String, required: true, unique: true },
    amountMinor: { type: Number, required: true, min: 1 },
    creatorHoldMinor: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "INR" },
    reasonCode: { type: String, maxlength: 100 },
    reasonDescription: { type: String, maxlength: 500 },
    status: {
      type: String,
      enum: ["OPEN", "UNDER_REVIEW", "WON", "LOST", "CLOSED"],
      default: "OPEN",
      index: true,
    },
    evidenceDueBy: { type: Date },
    resolutionNotes: { type: String, maxlength: 1000 },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

export interface IAdminAuditLog extends Document {
  _id: Types.ObjectId;
  actorId: Types.ObjectId;
  actorEmail: string;
  category: "SUBSCRIPTION" | "MARKETPLACE" | "PAYOUT" | "REFUND" | "DISPUTE" | "CREATOR_MODERATION";
  action: string;
  targetBusinessId?: Types.ObjectId;
  resourceType: string;
  resourceId?: string;
  reason: string;
  beforeState?: Record<string, unknown>;
  afterState?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: Date;
}

const AdminAuditLogSchema = new Schema<IAdminAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actorEmail: { type: String, required: true },
    category: {
      type: String,
      enum: ["SUBSCRIPTION", "MARKETPLACE", "PAYOUT", "REFUND", "DISPUTE", "CREATOR_MODERATION"],
      required: true,
      index: true,
    },
    action: { type: String, required: true },
    targetBusinessId: { type: Schema.Types.ObjectId, ref: "Business", index: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String },
    reason: { type: String, required: true, maxlength: 500 },
    beforeState: { type: Schema.Types.Mixed },
    afterState: { type: Schema.Types.Mixed },
    ipAddress: { type: String, maxlength: 64 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AdminAuditLogSchema.index({ createdAt: -1 });

export const CreatorProfile: Model<ICreatorProfile> =
  models.CreatorProfile || model<ICreatorProfile>("CreatorProfile", CreatorProfileSchema);
export const CreatorPayoutAccount: Model<ICreatorPayoutAccount> =
  models.CreatorPayoutAccount ||
  model<ICreatorPayoutAccount>("CreatorPayoutAccount", CreatorPayoutAccountSchema);
export const CreatorAgreement: Model<ICreatorAgreement> =
  models.CreatorAgreement || model<ICreatorAgreement>("CreatorAgreement", CreatorAgreementSchema);
export const MarketplaceOrder: Model<IMarketplaceOrder> =
  models.MarketplaceOrder || model<IMarketplaceOrder>("MarketplaceOrder", MarketplaceOrderSchema);
export const MarketplacePayment: Model<IMarketplacePayment> =
  models.MarketplacePayment ||
  model<IMarketplacePayment>("MarketplacePayment", MarketplacePaymentSchema);
export const CreatorEarning: Model<ICreatorEarning> =
  models.CreatorEarning || model<ICreatorEarning>("CreatorEarning", CreatorEarningSchema);
export const PlatformCommission: Model<IPlatformCommission> =
  models.PlatformCommission ||
  model<IPlatformCommission>("PlatformCommission", PlatformCommissionSchema);
export const FinancialLedgerEntry: Model<IFinancialLedgerEntry> =
  models.FinancialLedgerEntry ||
  model<IFinancialLedgerEntry>("FinancialLedgerEntry", FinancialLedgerEntrySchema);
export const CreatorPayout: Model<ICreatorPayout> =
  models.CreatorPayout || model<ICreatorPayout>("CreatorPayout", CreatorPayoutSchema);
export const TransferRecord: Model<ITransferRecord> =
  models.TransferRecord || model<ITransferRecord>("TransferRecord", TransferRecordSchema);
export const RefundRecord: Model<IRefundRecord> =
  models.RefundRecord || model<IRefundRecord>("RefundRecord", RefundRecordSchema);
export const DisputeRecord: Model<IDisputeRecord> =
  models.DisputeRecord || model<IDisputeRecord>("DisputeRecord", DisputeRecordSchema);
export const AdminAuditLog: Model<IAdminAuditLog> =
  models.AdminAuditLog || model<IAdminAuditLog>("AdminAuditLog", AdminAuditLogSchema);
