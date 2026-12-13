import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { WebsitePaymentTransaction } from "@/server/models";
import { connectDB } from "@/server/db/mongoose";
import { Types } from "mongoose";
import {
  getWebsitePaymentConfig,
  updateWebsitePaymentConfig,
  verifyBusinessPaymentTransaction,
} from "@/server/services/website-payment.service";

const updateConfigSchema = z.object({
  upi: z
    .object({
      enabled: z.boolean().optional(),
      upiId: z.string().trim().max(120).optional(),
      payeeName: z.string().trim().max(120).optional(),
      instructions: z.string().trim().max(400).optional(),
    })
    .optional(),
  upiQr: z
    .object({
      enabled: z.boolean().optional(),
      qrImageUrl: z.string().trim().max(1000).optional(),
      dynamicQrEnabled: z.boolean().optional(),
    })
    .optional(),
  razorpay: z
    .object({
      enabled: z.boolean().optional(),
      keyId: z.string().trim().max(120).optional(),
      keySecret: z.string().trim().max(200).optional(),
      webhookSecret: z.string().trim().max(200).optional(),
      linkedAccountId: z.string().trim().max(120).optional(),
    })
    .optional(),
});

const verifyTxSchema = z.object({
  transactionId: z.string().min(1),
  status: z.enum(["PAID", "FAILED"]),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("website:read");
    await connectDB();
    const [config, transactions] = await Promise.all([
      getWebsitePaymentConfig(ctx.businessId),
      WebsitePaymentTransaction.find({ businessId: new Types.ObjectId(ctx.businessId) })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
    ]);
    return ok(
      {
        config,
        transactions: transactions.map((t) => ({ ...t, id: t._id.toString() })),
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/website/payments", requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const body = await request.json();

    if (body && typeof body === "object" && "transactionId" in body) {
      const parsed = verifyTxSchema.parse(body);
      const transaction = await verifyBusinessPaymentTransaction(
        ctx.businessId,
        ctx.userId,
        parsed.transactionId,
        parsed.status
      );
      return ok({ transaction }, 200, requestId);
    }

    const parsed = updateConfigSchema.parse(body);
    const config = await updateWebsitePaymentConfig(ctx.businessId, ctx.userId, parsed);
    return ok({ config }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/payments", requestId);
  }
}
