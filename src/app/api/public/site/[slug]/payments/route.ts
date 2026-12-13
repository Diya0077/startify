import { z } from "zod";
import { handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  createPublicRazorpayOrder,
  createPublicUpiPendingPayment,
  getPublicWebsitePaymentMethods,
  verifyPublicRazorpayPayment,
} from "@/server/services/website-payment.service";

const initiateSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("upi_pending"),
    method: z.enum(["UPI_LINK", "UPI_QR"]),
    amountMinor: z.number().int().min(100),
    upiTransactionRef: z.string().trim().min(4).max(120),
    customerName: z.string().trim().max(120).optional(),
    customerEmail: z.string().trim().email().optional(),
    customerPhone: z.string().trim().max(30).optional(),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("razorpay_order"),
    amountMinor: z.number().int().min(100),
    customerName: z.string().trim().max(120).optional(),
    customerEmail: z.string().trim().email().optional(),
    customerPhone: z.string().trim().max(30).optional(),
    note: z.string().trim().max(300).optional(),
  }),
]);

const verifyRazorpaySchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const requestId = createRequestId();
  try {
    const { slug } = await context.params;
    const methods = await getPublicWebsitePaymentMethods(slug);
    return ok({ methods }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/public/site/[slug]/payments", requestId);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const requestId = createRequestId();
  try {
    const { slug } = await context.params;
    const body = await request.json();
    const parsed = initiateSchema.parse(body);

    if (parsed.action === "upi_pending") {
      const transaction = await createPublicUpiPendingPayment(slug, parsed);
      return ok({ transaction }, 201, requestId);
    }

    const order = await createPublicRazorpayOrder(slug, parsed);
    return ok({ order }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/public/site/[slug]/payments", requestId);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const requestId = createRequestId();
  try {
    const { slug } = await context.params;
    const body = await request.json();
    const parsed = verifyRazorpaySchema.parse(body);
    const transaction = await verifyPublicRazorpayPayment(slug, parsed);
    return ok({ transaction }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/public/site/[slug]/payments", requestId);
  }
}
