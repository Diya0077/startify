import { z } from "zod";
import { PLAN_IDS } from "@/lib/constants/plans";
import { INVOICE_STATUSES } from "@/server/models/billing.model";

export const invoiceItemSchema = z.object({
  serviceId: z.string().optional(),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(400).optional(),
  quantity: z.number().int().min(1).max(10000),
  unitPriceMinor: z.number().int().min(0),
  taxRateBps: z.number().int().min(0).max(10000).default(1800),
});

export const createInvoiceSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  bookingId: z.string().optional(),
  status: z.enum(["DRAFT", "SENT"]).default("DRAFT"),
  gstType: z.enum(["INTRA_STATE", "INTER_STATE", "NONE"]).default("INTRA_STATE"),
  issueDate: z.string().datetime().optional(),
  dueDate: z.string().datetime(),
  items: z.array(invoiceItemSchema).min(1, "At least one invoice item is required"),
  discountMinor: z.number().int().min(0).default(0),
  notes: z.string().trim().max(1000).optional(),
});

export const updateInvoiceSchema = z.object({
  status: z.enum(INVOICE_STATUSES).optional(),
  gstType: z.enum(["INTRA_STATE", "INTER_STATE", "NONE"]).optional(),
  dueDate: z.string().datetime().optional(),
  items: z.array(invoiceItemSchema).min(1).optional(),
  discountMinor: z.number().int().min(0).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const recordPaymentSchema = z.object({
  invoiceId: z.string().min(1, "Invoice is required"),
  amountMinor: z.number().int().min(1, "Amount must be greater than zero"),
  method: z.enum(["CASH", "UPI", "CARD", "BANK_TRANSFER", "RAZORPAY"]),
  reference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
  paidAt: z.string().datetime().optional(),
});

export const createSubscriptionCheckoutSchema = z.object({
  planId: z.enum(PLAN_IDS).refine((p) => p !== "FREE" && p !== "ENTERPRISE", {
    message: "Select Starter, Growth, or Scale for self-serve checkout.",
  }),
  billingInterval: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
});

export const verifyRazorpayPaymentSchema = z.object({
  razorpay_payment_id: z.string().min(1),
  razorpay_order_id: z.string().optional(),
  razorpay_subscription_id: z.string().optional(),
  razorpay_signature: z.string().min(1),
  planId: z.enum(PLAN_IDS),
  billingInterval: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
});
