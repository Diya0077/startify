import { z } from "zod";
import { INDUSTRY_IDS } from "@/lib/constants/industries";
import { ROLES } from "@/lib/constants/permissions";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must include at least one letter")
    .regex(/[0-9]/, "Password must include at least one number"),
  accountType: z.enum(["BUSINESS", "LEARNER"]).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required").max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, "Invalid reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must include at least one letter")
    .regex(/[0-9]/, "Password must include at least one number"),
  accountType: z.enum(["BUSINESS", "LEARNER"]).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must include at least one letter")
    .regex(/[0-9]/, "Password must include at least one number"),
});

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, "Business name must be at least 2 characters").max(140),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug can only contain lowercase letters, numbers, and hyphens")
    .min(3)
    .max(64)
    .optional(),
  industry: z.enum(INDUSTRY_IDS).default("SALON"),
  description: z.string().trim().max(2000).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(32).optional(),
  address: z.string().trim().max(400).optional(),
  logo: z.string().trim().url().optional().or(z.literal("")),
  timezone: z.string().trim().min(2).max(80).default("Asia/Kolkata"),
  currency: z.string().trim().min(3).max(6).toUpperCase().default("INR"),
});

export const updateBusinessSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  industry: z.enum(INDUSTRY_IDS).optional(),
  description: z.string().trim().max(2000).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(32).optional(),
  address: z.string().trim().max(400).optional(),
  website: z.string().trim().max(254).optional(),
  logo: z.string().trim().max(500).optional(),
  timezone: z.string().trim().max(80).optional(),
  currency: z.string().trim().max(6).toUpperCase().optional(),
  taxInformation: z
    .object({
      gstin: z.string().trim().max(20).optional(),
      pan: z.string().trim().max(16).optional(),
      legalName: z.string().trim().max(160).optional(),
      defaultTaxRateBps: z.number().int().min(0).max(10000).optional(),
      placeOfSupply: z.string().trim().max(80).optional(),
    })
    .optional(),
  workingHours: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        isOpen: z.boolean(),
        openTime: z.string().regex(/^\d{2}:\d{2}$/),
        closeTime: z.string().regex(/^\d{2}:\d{2}$/),
      })
    )
    .optional(),
  holidays: z
    .array(
      z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        name: z.string().trim().min(1).max(120),
      })
    )
    .optional(),
  settings: z
    .object({
      bookingBufferMinutes: z.number().int().min(0).max(120).optional(),
      whatsappNumber: z.string().trim().max(32).optional(),
      googleMapsUrl: z.string().trim().max(500).optional(),
      invoicePrefix: z.string().trim().min(1).max(12).optional(),
    })
    .optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email("Valid email required").toLowerCase(),
  role: z.enum(ROLES).refine((r) => r !== "OWNER", "Cannot invite another OWNER"),
  permissions: z.array(z.string()).optional(),
});

export const updateMemberSchema = z.object({
  role: z.enum(ROLES).refine((r) => r !== "OWNER", "Cannot promote to OWNER directly").optional(),
  permissions: z.array(z.string()).optional(),
  invitationStatus: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
});
