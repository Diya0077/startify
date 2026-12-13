import { handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { processRazorpayWebhook } from "@/server/services/subscription.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    // Must read exact raw body text for HMAC-SHA256 webhook signature verification
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");
    const eventIdHeader = request.headers.get("x-razorpay-event-id");

    const result = await processRazorpayWebhook({
      rawBody,
      signature,
      eventIdHeader,
    });

    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/webhooks/razorpay", requestId);
  }
}
