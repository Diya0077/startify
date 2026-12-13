import { Schema, model, models, type Document, type Model, type Types } from "mongoose";

export const BOOKING_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export interface IServiceCurriculumItem {
  title: string;
  duration?: string;
  description?: string;
}

export interface IServicePricingTier {
  name: string;
  priceMinor: number;
  billingType: "ONE_TIME" | "SUBSCRIPTION";
  interval?: "MONTHLY" | "QUARTERLY" | "YEARLY";
  badge?: string;
  features: string[];
}

export interface IService extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  name: string;
  description?: string;
  priceMinor: number;
  pricingType: "ONE_TIME" | "SUBSCRIPTION" | "FREE";
  billingInterval?: "MONTHLY" | "QUARTERLY" | "YEARLY";
  durationMinutes: number;
  category: string;
  image?: string;
  level?: string;
  instructorName?: string;
  highlights: string[];
  curriculum: IServiceCurriculumItem[];
  pricingTiers: IServicePricingTier[];
  isAvailable: boolean;
  assignedStaffIds: Types.ObjectId[];
  taxRateBps: number;
  createdAt: Date;
  updatedAt: Date;
}

const ServiceSchema = new Schema<IService>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 2000 },
    priceMinor: { type: Number, required: true, min: 0 },
    pricingType: {
      type: String,
      enum: ["ONE_TIME", "SUBSCRIPTION", "FREE"],
      default: "ONE_TIME",
    },
    billingInterval: {
      type: String,
      enum: ["MONTHLY", "QUARTERLY", "YEARLY"],
    },
    durationMinutes: { type: Number, required: true, min: 5, max: 720, default: 45 },
    category: { type: String, trim: true, default: "General", maxlength: 80 },
    image: { type: String, trim: true },
    level: { type: String, trim: true, maxlength: 60 },
    instructorName: { type: String, trim: true, maxlength: 120 },
    highlights: { type: [String], default: [] },
    curriculum: {
      type: [
        {
          title: { type: String, required: true, trim: true, maxlength: 140 },
          duration: { type: String, trim: true, maxlength: 40 },
          description: { type: String, trim: true, maxlength: 400 },
        },
      ],
      default: [],
    },
    pricingTiers: {
      type: [
        {
          name: { type: String, required: true, trim: true, maxlength: 80 },
          priceMinor: { type: Number, required: true, min: 0 },
          billingType: { type: String, enum: ["ONE_TIME", "SUBSCRIPTION"], default: "ONE_TIME" },
          interval: { type: String, enum: ["MONTHLY", "QUARTERLY", "YEARLY"] },
          badge: { type: String, trim: true, maxlength: 40 },
          features: { type: [String], default: [] },
        },
      ],
      default: [],
    },
    isAvailable: { type: Boolean, default: true },
    assignedStaffIds: [{ type: Schema.Types.ObjectId, ref: "Staff" }],
    taxRateBps: { type: Number, default: 1800, min: 0, max: 10000 },
  },
  { timestamps: true }
);

ServiceSchema.index({ businessId: 1, isAvailable: 1, category: 1 });

export const Service: Model<IService> =
  models.Service || model<IService>("Service", ServiceSchema);

export interface IStaffSchedule {
  dayOfWeek: number;
  isAvailable: boolean;
  startTime: string; // "09:00"
  endTime: string; // "19:00"
  breakStart?: string; // "13:00"
  breakEnd?: string; // "14:00"
}

export interface IStaff extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  userId?: Types.ObjectId;
  name: string;
  email?: string;
  phone?: string;
  roleTitle: string;
  avatar?: string;
  bio?: string;
  specialties: string[];
  isActive: boolean;
  availability: IStaffSchedule[];
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_STAFF_AVAILABILITY: IStaffSchedule[] = [
  { dayOfWeek: 0, isAvailable: false, startTime: "10:00", endTime: "18:00" },
  { dayOfWeek: 1, isAvailable: true, startTime: "09:00", endTime: "19:00", breakStart: "13:00", breakEnd: "14:00" },
  { dayOfWeek: 2, isAvailable: true, startTime: "09:00", endTime: "19:00", breakStart: "13:00", breakEnd: "14:00" },
  { dayOfWeek: 3, isAvailable: true, startTime: "09:00", endTime: "19:00", breakStart: "13:00", breakEnd: "14:00" },
  { dayOfWeek: 4, isAvailable: true, startTime: "09:00", endTime: "19:00", breakStart: "13:00", breakEnd: "14:00" },
  { dayOfWeek: 5, isAvailable: true, startTime: "09:00", endTime: "19:00", breakStart: "13:00", breakEnd: "14:00" },
  { dayOfWeek: 6, isAvailable: true, startTime: "10:00", endTime: "18:00" },
];

const StaffSchema = new Schema<IStaff>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 32 },
    roleTitle: { type: String, trim: true, default: "Specialist", maxlength: 80 },
    avatar: { type: String, trim: true },
    bio: { type: String, trim: true, maxlength: 600 },
    specialties: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    availability: {
      type: [
        {
          dayOfWeek: { type: Number, min: 0, max: 6, required: true },
          isAvailable: { type: Boolean, default: true },
          startTime: { type: String, default: "09:00" },
          endTime: { type: String, default: "19:00" },
          breakStart: { type: String },
          breakEnd: { type: String },
        },
      ],
      default: DEFAULT_STAFF_AVAILABILITY,
    },
  },
  { timestamps: true }
);

StaffSchema.index({ businessId: 1, isActive: 1 });

export const Staff: Model<IStaff> = models.Staff || model<IStaff>("Staff", StaffSchema);

export interface IBooking extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  customerId: Types.ObjectId;
  serviceId: Types.ObjectId;
  staffId?: Types.ObjectId;
  startTime: Date;
  endTime: Date;
  bufferEndTime: Date;
  timezone: string;
  status: BookingStatus;
  priceMinor: number;
  notes?: string;
  source: "DASHBOARD" | "WEBSITE" | "WHATSAPP";
  createdBy?: Types.ObjectId;
  cancelledReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BookingSchema = new Schema<IBooking>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    serviceId: { type: Schema.Types.ObjectId, ref: "Service", required: true },
    staffId: { type: Schema.Types.ObjectId, ref: "Staff" },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    bufferEndTime: { type: Date, required: true },
    timezone: { type: String, default: "Asia/Kolkata" },
    status: { type: String, enum: BOOKING_STATUSES, default: "CONFIRMED" },
    priceMinor: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true, maxlength: 2000 },
    source: { type: String, enum: ["DASHBOARD", "WEBSITE", "WHATSAPP"], default: "DASHBOARD" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    cancelledReason: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true }
);

BookingSchema.index({ businessId: 1, startTime: 1 });
BookingSchema.index({ businessId: 1, staffId: 1, startTime: 1, bufferEndTime: 1, status: 1 });
BookingSchema.index({ businessId: 1, customerId: 1, startTime: -1 });
BookingSchema.index({ businessId: 1, status: 1, startTime: -1 });

export const Booking: Model<IBooking> =
  models.Booking || model<IBooking>("Booking", BookingSchema);
