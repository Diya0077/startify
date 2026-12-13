import Razorpay from "razorpay";
import { hmacSha256Hex, timingSafeEqualHex } from "@/server/security/crypto";

let razorpayInstance: Razorpay | null = null;

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      process.env.RAZORPAY_KEY_ID.trim().length > 0 &&
      process.env.RAZORPAY_KEY_SECRET.trim().length > 0
  );
}

export function isRazorpayTestMode(): boolean {
  const id = process.env.RAZORPAY_KEY_ID || "";
  return !id || id.startsWith("rzp_test_");
}

export function getRazorpayClient(): Razorpay {
  if (!isRazorpayConfigured()) {
    throw new Error("RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured.");
  }
  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });
  }
  return razorpayInstance;
}

export function verifyRazorpayCheckoutSignature(params: {
  paymentId: string;
  orderId?: string;
  subscriptionId?: string;
  signature: string;
  secret?: string;
}): boolean {
  const keySecret = params.secret ?? process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret || !params.signature || !params.paymentId) {
    return false;
  }

  const payload = params.subscriptionId
    ? `${params.paymentId}|${params.subscriptionId}`
    : params.orderId
      ? `${params.orderId}|${params.paymentId}`
      : "";

  if (!payload) return false;
  const expected = hmacSha256Hex(keySecret, payload);
  return timingSafeEqualHex(expected, params.signature);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string | Buffer,
  signature: string | null,
  secret?: string
): boolean {
  const webhookSecret = secret ?? process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret || !signature) return false;
  const expected = hmacSha256Hex(webhookSecret, rawBody);
  return timingSafeEqualHex(expected, signature);
}
