import { Schema, model, models, type Document, type Model, type Types } from "mongoose";

export const LEAD_STATUSES = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = ["WEBSITE", "MANUAL", "WHATSAPP", "REFERRAL", "IMPORT"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export interface ICustomer extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  address?: string;
  gstin?: string;
  tags: string[];
  notes?: string;
  source?: string;
  totalBookings: number;
  totalSpentMinor: number;
  lastVisitAt?: Date;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<ICustomer>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 32 },
    company: { type: String, trim: true, maxlength: 140 },
    address: { type: String, trim: true, maxlength: 400 },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 20 },
    tags: { type: [String], default: [] },
    notes: { type: String, trim: true, maxlength: 4000 },
    source: { type: String, trim: true, maxlength: 60 },
    totalBookings: { type: Number, default: 0, min: 0 },
    totalSpentMinor: { type: Number, default: 0, min: 0 },
    lastVisitAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

CustomerSchema.index({ businessId: 1, createdAt: -1 });
CustomerSchema.index({ businessId: 1, email: 1 }, { sparse: true });
CustomerSchema.index({ businessId: 1, phone: 1 }, { sparse: true });
CustomerSchema.index({ businessId: 1, name: "text", email: "text", phone: "text" });

export const Customer: Model<ICustomer> =
  models.Customer || model<ICustomer>("Customer", CustomerSchema);

export interface ILead extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  name: string;
  email?: string;
  phone?: string;
  source: LeadSource;
  status: LeadStatus;
  assignedTo?: Types.ObjectId;
  followUpDate?: Date;
  estimatedValueMinor: number;
  notes?: string;
  convertedCustomerId?: Types.ObjectId;
  convertedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const LeadSchema = new Schema<ILead>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 32 },
    source: { type: String, enum: LEAD_SOURCES, default: "MANUAL" },
    status: { type: String, enum: LEAD_STATUSES, default: "NEW" },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User" },
    followUpDate: { type: Date },
    estimatedValueMinor: { type: Number, default: 0, min: 0 },
    notes: { type: String, trim: true, maxlength: 4000 },
    convertedCustomerId: { type: Schema.Types.ObjectId, ref: "Customer" },
    convertedAt: { type: Date },
  },
  { timestamps: true }
);

LeadSchema.index({ businessId: 1, status: 1, createdAt: -1 });
LeadSchema.index({ businessId: 1, assignedTo: 1 });
LeadSchema.index({ businessId: 1, followUpDate: 1 });

export const Lead: Model<ILead> = models.Lead || model<ILead>("Lead", LeadSchema);

export interface ILeadActivity extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  leadId?: Types.ObjectId;
  customerId?: Types.ObjectId;
  type: "NOTE" | "STATUS_CHANGE" | "CALL" | "EMAIL" | "BOOKING" | "INVOICE" | "CONVERSION";
  title: string;
  description?: string;
  actorId?: Types.ObjectId;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const LeadActivitySchema = new Schema<ILeadActivity>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", index: true },
    type: {
      type: String,
      enum: ["NOTE", "STATUS_CHANGE", "CALL", "EMAIL", "BOOKING", "INVOICE", "CONVERSION"],
      default: "NOTE",
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000 },
    actorId: { type: Schema.Types.ObjectId, ref: "User" },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

LeadActivitySchema.index({ businessId: 1, customerId: 1, createdAt: -1 });
LeadActivitySchema.index({ businessId: 1, leadId: 1, createdAt: -1 });

export const LeadActivity: Model<ILeadActivity> =
  models.LeadActivity || model<ILeadActivity>("LeadActivity", LeadActivitySchema);
