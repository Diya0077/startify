import { Schema, model, models, type Document, type Model, type Types } from "mongoose";
import { INDUSTRY_IDS, type IndustryId } from "@/lib/constants/industries";
import { ROLES, type Role } from "@/lib/constants/permissions";

export interface IWorkingHour {
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
  isOpen: boolean;
  openTime: string; // "09:00"
  closeTime: string; // "20:00"
}

export interface IBusiness extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  industry: IndustryId;
  logo?: string;
  description?: string;
  email?: string;
  phone?: string;
  address?: string;
  website?: string;
  timezone: string;
  currency: string;
  taxInformation: {
    gstin?: string;
    pan?: string;
    legalName?: string;
    defaultTaxRateBps: number;
    placeOfSupply?: string;
  };
  ownerId: Types.ObjectId;
  subscriptionId?: Types.ObjectId;
  workingHours: IWorkingHour[];
  holidays: Array<{ date: string; name: string }>;
  settings: {
    bookingBufferMinutes: number;
    whatsappNumber?: string;
    googleMapsUrl?: string;
    invoicePrefix: string;
    nextInvoiceSeq: number;
    industryConfig?: Record<string, unknown>;
  };
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_WORKING_HOURS: IWorkingHour[] = [
  { dayOfWeek: 0, isOpen: false, openTime: "10:00", closeTime: "18:00" },
  { dayOfWeek: 1, isOpen: true, openTime: "09:00", closeTime: "20:00" },
  { dayOfWeek: 2, isOpen: true, openTime: "09:00", closeTime: "20:00" },
  { dayOfWeek: 3, isOpen: true, openTime: "09:00", closeTime: "20:00" },
  { dayOfWeek: 4, isOpen: true, openTime: "09:00", closeTime: "20:00" },
  { dayOfWeek: 5, isOpen: true, openTime: "09:00", closeTime: "20:00" },
  { dayOfWeek: 6, isOpen: true, openTime: "10:00", closeTime: "20:00" },
];

const BusinessSchema = new Schema<IBusiness>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 80 },
    industry: { type: String, enum: INDUSTRY_IDS, required: true, default: "SALON" },
    logo: { type: String, trim: true },
    description: { type: String, trim: true, maxlength: 2000 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 32 },
    address: { type: String, trim: true, maxlength: 400 },
    website: { type: String, trim: true, maxlength: 254 },
    timezone: { type: String, default: "Asia/Kolkata" },
    currency: { type: String, default: "INR", uppercase: true, maxlength: 6 },
    taxInformation: {
      gstin: { type: String, trim: true, uppercase: true, maxlength: 20 },
      pan: { type: String, trim: true, uppercase: true, maxlength: 16 },
      legalName: { type: String, trim: true, maxlength: 160 },
      defaultTaxRateBps: { type: Number, default: 1800, min: 0, max: 10000 },
      placeOfSupply: { type: String, trim: true, maxlength: 80 },
    },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: "Subscription" },
    workingHours: {
      type: [
        {
          dayOfWeek: { type: Number, min: 0, max: 6, required: true },
          isOpen: { type: Boolean, default: true },
          openTime: { type: String, default: "09:00" },
          closeTime: { type: String, default: "20:00" },
        },
      ],
      default: DEFAULT_WORKING_HOURS,
    },
    holidays: {
      type: [
        {
          date: { type: String, required: true },
          name: { type: String, required: true, maxlength: 120 },
        },
      ],
      default: [],
    },
    settings: {
      bookingBufferMinutes: { type: Number, default: 10, min: 0, max: 120 },
      whatsappNumber: { type: String, trim: true, maxlength: 32 },
      googleMapsUrl: { type: String, trim: true, maxlength: 500 },
      invoicePrefix: { type: String, default: "INV", uppercase: true, maxlength: 12 },
      nextInvoiceSeq: { type: Number, default: 1, min: 1 },
      industryConfig: { type: Schema.Types.Mixed, default: {} },
    },
  },
  { timestamps: true }
);

export const Business: Model<IBusiness> =
  models.Business || model<IBusiness>("Business", BusinessSchema);

export interface IMembership extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  businessId: Types.ObjectId;
  role: Role;
  permissions: string[];
  invitationStatus: "ACTIVE" | "INVITED" | "SUSPENDED";
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const MembershipSchema = new Schema<IMembership>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true },
    role: { type: String, enum: ROLES, required: true, default: "STAFF" },
    permissions: { type: [String], default: [] },
    invitationStatus: {
      type: String,
      enum: ["ACTIVE", "INVITED", "SUSPENDED"],
      default: "ACTIVE",
    },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

MembershipSchema.index({ userId: 1, businessId: 1 }, { unique: true });
MembershipSchema.index({ businessId: 1, invitationStatus: 1 });

export const Membership: Model<IMembership> =
  models.Membership || model<IMembership>("Membership", MembershipSchema);

export interface IInvitation extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  email: string;
  role: Role;
  permissions: string[];
  tokenHash: string;
  invitedBy: Types.ObjectId;
  status: "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";
  expiresAt: Date;
  acceptedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const InvitationSchema = new Schema<IInvitation>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ROLES, required: true, default: "STAFF" },
    permissions: { type: [String], default: [] },
    tokenHash: { type: String, required: true, unique: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED", "EXPIRED", "REVOKED"],
      default: "PENDING",
    },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date },
  },
  { timestamps: true }
);

InvitationSchema.index({ businessId: 1, email: 1, status: 1 });

export const Invitation: Model<IInvitation> =
  models.Invitation || model<IInvitation>("Invitation", InvitationSchema);
