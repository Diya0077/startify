import Razorpay from "razorpay";
import { hmacSha256Hex, timingSafeEqualHex } from "@/server/security/crypto";

let razorpayInstance: Razorpay | null = null;
let cachedKeySignature = "";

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

export function isRazorpayRouteEnabled(): boolean {
  return (
    isRazorpayConfigured() &&
    process.env.RAZORPAY_ROUTE_ENABLED === "true"
  );
}

export function isRazorpayRouteApprovedLive(): boolean {
  return (
    isRazorpayRouteEnabled() &&
    !isRazorpayTestMode() &&
    process.env.RAZORPAY_ROUTE_APPROVED === "true"
  );
}

export interface RazorpayCapabilities {
  gatewayConfigured: boolean;
  testMode: boolean;
  routeEnabled: boolean;
  routeApprovedLive: boolean;
  livePayoutsEnabled: boolean;
  statusMessage: string;
}

export function getRazorpayCapabilities(): RazorpayCapabilities {
  const gatewayConfigured = isRazorpayConfigured();
  const testMode = isRazorpayTestMode();
  const routeEnabled = isRazorpayRouteEnabled();
  const routeApprovedLive = isRazorpayRouteApprovedLive();
  const livePayoutsEnabled = routeEnabled && routeApprovedLive && !testMode;

  let statusMessage =
    "Razorpay Gateway is not configured. Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.";
  if (gatewayConfigured && testMode && !routeEnabled) {
    statusMessage =
      "Running in Razorpay Test Mode without Route split-settlement enabled. Live creator bank payouts are disabled until Razorpay Route is approved and enabled.";
  } else if (gatewayConfigured && testMode && routeEnabled) {
    statusMessage =
      "Razorpay Route is enabled in Test Mode. Live creator bank transfers are disabled until switched to approved live Route credentials.";
  } else if (gatewayConfigured && !testMode && !routeApprovedLive) {
    statusMessage =
      "Live Razorpay Gateway is active, but Razorpay Route marketplace split-settlement approval (RAZORPAY_ROUTE_ENABLED & RAZORPAY_ROUTE_APPROVED) is not active. Live payouts remain blocked.";
  } else if (livePayoutsEnabled) {
    statusMessage = "Razorpay Route live marketplace split-settlement and payouts are active.";
  }

  return {
    gatewayConfigured,
    testMode,
    routeEnabled,
    routeApprovedLive,
    livePayoutsEnabled,
    statusMessage,
  };
}

export function getRazorpayClient(): Razorpay {
  if (!isRazorpayConfigured()) {
    throw new Error("RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured.");
  }
  const sig = `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`;
  if (!razorpayInstance || cachedKeySignature !== sig) {
    razorpayInstance = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });
    cachedKeySignature = sig;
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
