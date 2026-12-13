import { z } from "zod";
import { LEAD_SOURCES, LEAD_STATUSES } from "@/server/models/crm.model";

export const createCustomerSchema = z.object({
  name: z.string().trim().min(2, "Customer name is required").max(140),
  email: z.string().trim().email("Invalid email").toLowerCase().optional().or(z.literal("")),
  phone: z.string().trim().max(32).optional(),
  company: z.string().trim().max(140).optional(),
  address: z.string().trim().max(400).optional(),
  gstin: z.string().trim().max(20).optional(),
  tags: z.array(z.string().trim().max(40)).max(20).optional(),
  notes: z.string().trim().max(4000).optional(),
  source: z.string().trim().max(60).optional(),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const createLeadSchema = z.object({
  name: z.string().trim().min(2, "Lead name is required").max(140),
  email: z.string().trim().email("Invalid email").toLowerCase().optional().or(z.literal("")),
  phone: z.string().trim().max(32).optional(),
  source: z.enum(LEAD_SOURCES).default("MANUAL"),
  status: z.enum(LEAD_STATUSES).default("NEW"),
  assignedTo: z.string().trim().optional().or(z.literal("")),
  followUpDate: z.string().datetime().optional().or(z.literal("")),
  estimatedValueMinor: z.number().int().min(0).default(0),
  notes: z.string().trim().max(4000).optional(),
});

export const updateLeadSchema = createLeadSchema.partial();

export const createActivitySchema = z.object({
  type: z.enum(["NOTE", "STATUS_CHANGE", "CALL", "EMAIL", "BOOKING", "INVOICE", "CONVERSION"]).default("NOTE"),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
});
