import { z } from "zod";
import { BOOKING_STATUSES } from "@/server/models/operations.model";

const curriculumItemSchema = z.object({
  title: z.string().trim().min(1).max(140),
  duration: z.string().trim().max(40).optional(),
  description: z.string().trim().max(400).optional(),
});

const pricingTierSchema = z.object({
  name: z.string().trim().min(1).max(80),
  priceMinor: z.number().int().min(0),
  billingType: z.enum(["ONE_TIME", "SUBSCRIPTION"]).default("ONE_TIME"),
  interval: z.enum(["MONTHLY", "QUARTERLY", "YEARLY"]).optional(),
  badge: z.string().trim().max(40).optional(),
  features: z.array(z.string().trim().max(120)).max(12).default([]),
});

export const createServiceSchema = z.object({
  name: z.string().trim().min(2, "Service name is required").max(140),
  description: z.string().trim().max(2000).optional(),
  priceMinor: z.number().int().min(0),
  pricingType: z.enum(["ONE_TIME", "SUBSCRIPTION", "FREE"]).default("ONE_TIME"),
  billingInterval: z.enum(["MONTHLY", "QUARTERLY", "YEARLY"]).optional(),
  durationMinutes: z.number().int().min(5).max(720).default(45),
  category: z.string().trim().min(1).max(80).default("General"),
  image: z.string().trim().max(500).optional(),
  level: z.string().trim().max(60).optional(),
  instructorName: z.string().trim().max(120).optional(),
  highlights: z.array(z.string().trim().max(140)).max(16).default([]),
  curriculum: z.array(curriculumItemSchema).max(30).default([]),
  pricingTiers: z.array(pricingTierSchema).max(6).default([]),
  isAvailable: z.boolean().default(true),
  assignedStaffIds: z.array(z.string()).default([]),
  taxRateBps: z.number().int().min(0).max(10000).default(1800),
});

export const updateServiceSchema = createServiceSchema.partial();

const scheduleItemSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  isAvailable: z.boolean(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  breakStart: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  breakEnd: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
});

export const createStaffSchema = z.object({
  name: z.string().trim().min(2, "Staff name is required").max(120),
  email: z.string().trim().email().toLowerCase().optional().or(z.literal("")),
  phone: z.string().trim().max(32).optional(),
  roleTitle: z.string().trim().min(1).max(80).default("Specialist"),
  avatar: z.string().trim().max(500).optional(),
  bio: z.string().trim().max(600).optional(),
  specialties: z.array(z.string().trim().max(60)).max(20).default([]),
  isActive: z.boolean().default(true),
  availability: z.array(scheduleItemSchema).optional(),
});

export const updateStaffSchema = createStaffSchema.partial();

export const createBookingSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  serviceId: z.string().min(1, "Service is required"),
  staffId: z.string().optional().or(z.literal("")),
  startTime: z.string().datetime("Valid ISO start time required"),
  status: z.enum(BOOKING_STATUSES).default("CONFIRMED"),
  notes: z.string().trim().max(2000).optional(),
  source: z.enum(["DASHBOARD", "WEBSITE", "WHATSAPP"]).default("DASHBOARD"),
});

export const updateBookingSchema = z.object({
  serviceId: z.string().optional(),
  staffId: z.string().optional().or(z.literal("")),
  startTime: z.string().datetime().optional(),
  status: z.enum(BOOKING_STATUSES).optional(),
  notes: z.string().trim().max(2000).optional(),
  cancelledReason: z.string().trim().max(300).optional(),
});
