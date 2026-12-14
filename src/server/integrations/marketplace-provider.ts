import crypto from "node:crypto";
import {
  getRazorpayCapabilities,
  getRazorpayClient,
  isRazorpayConfigured,
  isRazorpayRouteEnabled,
  isRazorpayTestMode,
  type RazorpayCapabilities,
} from "@/server/integrations/razorpay";
import type { PayoutAccountStatus } from "@/server/models/finance.model";
import { AppError } from "@/server/security/http";

export interface MarketplaceOrderInput {
  amountMinor: number;
  currency: string;
  receipt: string;
  notes: Record<string, string>;
  linkedAccountId?: string;
  creatorShareMinor?: number;
}

export interface MarketplaceOrderResult {
  provider: "RAZORPAY" | "RAZORPAY_ROUTE";
  providerOrderId: string;
  keyId: string;
  amountMinor: number;
  currency: string;
  routeTransferAttached: boolean;
  isTestMode: boolean;
}

export interface LinkedAccountOnboardingInput {
  businessId: string;
  businessName: string;
  legalBusinessName: string;
  email: string;
  phone: string;
  businessType: string;
  pan?: string;
  gst?: string;
  contactName: string;
  category?: string;
  subcategory?: string;
  street1?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface LinkedAccountOnboardingResult {
  provider: "RAZORPAY_ROUTE";
  linkedAccountId: string;
  status: PayoutAccountStatus;
  onboardingUrl?: string;
  isTestMode: boolean;
  providerMetadata: Record<string, unknown>;
}

export interface TransferCreationInput {
  linkedAccountId: string;
  amountMinor: number;
  currency: string;
  sourcePaymentId?: string;
  idempotencyKey: string;
  notes?: Record<string, string>;
}

export interface TransferCreationResult {
  provider: "RAZORPAY_ROUTE";
  providerTransferId: string;
  status: "CREATED" | "PENDING" | "PROCESSED" | "FAILED";
  providerMode: "LIVE_ROUTE" | "TEST_MODE";
  providerResponse: Record<string, unknown>;
}

export interface TransferStatusResult {
  providerTransferId: string;
  status: "CREATED" | "PENDING" | "PROCESSED" | "SETTLED" | "FAILED" | "REVERSED";
  settlementId?: string;
  failureReason?: string;
  providerResponse?: Record<string, unknown>;
}

export interface RefundCreationInput {
  providerPaymentId: string;
  amountMinor: number;
  notes?: Record<string, string>;
  reverseAllTransfers?: boolean;
}

export interface RefundCreationResult {
  providerRefundId: string;
  status: "INITIATED" | "PROCESSED" | "FAILED";
  providerResponse?: Record<string, unknown>;
}

export interface MarketplacePaymentProvider {
  readonly name: "RAZORPAY_ROUTE";
  getCapabilities(): RazorpayCapabilities;
  initiateLinkedAccountOnboarding(
    input: LinkedAccountOnboardingInput
  ): Promise<LinkedAccountOnboardingResult>;
  fetchLinkedAccountStatus(linkedAccountId: string): Promise<{
    status: PayoutAccountStatus;
    providerMetadata: Record<string, unknown>;
  }>;
  createMarketplaceOrder(input: MarketplaceOrderInput): Promise<MarketplaceOrderResult>;
  createTransfer(input: TransferCreationInput): Promise<TransferCreationResult>;
  fetchTransferStatus(providerTransferId: string): Promise<TransferStatusResult>;
  createRefund(input: RefundCreationInput): Promise<RefundCreationResult>;
}

function mapRazorpayAccountStatus(rawStatus?: string): PayoutAccountStatus {
  switch ((rawStatus || "").toLowerCase()) {
    case "activated":
    case "active":
      return "ACTIVE";
    case "under_review":
      return "UNDER_REVIEW";
    case "needs_clarification":
      return "KYC_PENDING";
    case "suspended":
      return "RESTRICTED";
    case "rejected":
    case "disabled":
      return "REJECTED";
    case "created":
      return "ONBOARDING_STARTED";
    default:
      return "KYC_PENDING";
  }
}

export class RazorpayRouteMarketplaceProvider implements MarketplacePaymentProvider {
  readonly name = "RAZORPAY_ROUTE" as const;

  getCapabilities(): RazorpayCapabilities {
    return getRazorpayCapabilities();
  }

  async initiateLinkedAccountOnboarding(
    input: LinkedAccountOnboardingInput
  ): Promise<LinkedAccountOnboardingResult> {
    const caps = this.getCapabilities();
    if (!caps.gatewayConfigured) {
      throw new AppError(
        "RAZORPAY_NOT_CONFIGURED",
        "Razorpay credentials are not configured on the server.",
        503
      );
    }

    // If Razorpay Route API is enabled, call official Accounts v2 API
    if (caps.routeEnabled) {
      try {
        const client = getRazorpayClient();
        const account = await client.accounts.create({
          email: input.email,
          phone: input.phone,
          type: "route",
          reference_id: `startify_biz_${input.businessId}`,
          legal_business_name: input.legalBusinessName,
          customer_facing_business_name: input.businessName,
          business_type: input.businessType,
          contact_name: input.contactName,
          ...(input.pan || input.gst
            ? {
                legal_info: {
                  ...(input.pan ? { pan: input.pan } : {}),
                  ...(input.gst ? { gst: input.gst } : {}),
                },
              }
            : {}),
          profile: {
            category: input.category || "education",
            subcategory: input.subcategory || "elearning",
            addresses: {
              registered: {
                street1: input.street1 || "Business Address",
                street2: "India",
                city: input.city || "Bengaluru",
                state: input.state || "KA",
                postal_code: input.postalCode || "560001",
                country: input.country || "IN",
              },
            },
          },
        });

        return {
          provider: "RAZORPAY_ROUTE",
          linkedAccountId: account.id,
          status: mapRazorpayAccountStatus(account.status),
          isTestMode: caps.testMode,
          providerMetadata: {
            accountId: account.id,
            rawStatus: account.status,
            referenceId: account.reference_id,
          },
        };
      } catch (err) {
        if (caps.routeApprovedLive) {
          throw new AppError(
            "RAZORPAY_ROUTE_ERROR",
            err instanceof Error ? err.message : "Failed to create Razorpay Route linked account.",
            502
          );
        }
      }
    }

    // In Test Mode or when Razorpay Route is not yet enabled on the Razorpay merchant account,
    // create an onboarding draft record clearly marked as non-live / pending Route approval.
    if (!caps.testMode && !caps.routeEnabled) {
      throw new AppError(
        "ROUTE_NOT_APPROVED",
        "Razorpay Route is not approved/enabled for live onboarding. Enable RAZORPAY_ROUTE_ENABLED after Razorpay Route approval.",
        403
      );
    }

    const testAccountId = `acc_test_${crypto.randomBytes(6).toString("hex")}`;
    return {
      provider: "RAZORPAY_ROUTE",
      linkedAccountId: testAccountId,
      status: "ONBOARDING_STARTED",
      isTestMode: true,
      providerMetadata: {
        mode: "TEST_ONBOARDING_DRAFT",
        routeEnabled: caps.routeEnabled,
        routeApprovedLive: caps.routeApprovedLive,
        note: "Test-mode onboarding draft. Live linked-account verification requires Razorpay Route activation.",
      },
    };
  }

  async fetchLinkedAccountStatus(linkedAccountId: string): Promise<{
    status: PayoutAccountStatus;
    providerMetadata: Record<string, unknown>;
  }> {
    const caps = this.getCapabilities();
    if (!caps.gatewayConfigured || !caps.routeEnabled || linkedAccountId.startsWith("acc_test_")) {
      return {
        status: linkedAccountId.startsWith("acc_test_") ? "KYC_PENDING" : "UNDER_REVIEW",
        providerMetadata: {
          mode: caps.testMode ? "TEST_MODE" : "ROUTE_UNAVAILABLE",
          checkedAt: new Date().toISOString(),
        },
      };
    }

    const client = getRazorpayClient();
    const acc = await client.accounts.fetch(linkedAccountId);
    return {
      status: mapRazorpayAccountStatus(acc.status),
      providerMetadata: {
        accountId: acc.id,
        rawStatus: acc.status,
        checkedAt: new Date().toISOString(),
      },
    };
  }

  async createMarketplaceOrder(input: MarketplaceOrderInput): Promise<MarketplaceOrderResult> {
    if (!isRazorpayConfigured()) {
      throw new AppError(
        "PAYMENT_NOT_CONFIGURED",
        "Startify Razorpay checkout credentials are not configured.",
        503
      );
    }

    const client = getRazorpayClient();
    const canAttachRouteTransfer =
      isRazorpayRouteEnabled() &&
      Boolean(input.linkedAccountId && !input.linkedAccountId.startsWith("acc_test_")) &&
      typeof input.creatorShareMinor === "number" &&
      input.creatorShareMinor > 0;

    const orderPayload: Parameters<typeof client.orders.create>[0] = {
      amount: input.amountMinor,
      currency: input.currency || "INR",
      receipt: input.receipt,
      notes: input.notes,
      ...(canAttachRouteTransfer
        ? {
            transfers: [
              {
                account: input.linkedAccountId!,
                amount: input.creatorShareMinor!,
                currency: input.currency || "INR",
                notes: {
                  flow: "LMS_MARKETPLACE_SPLIT",
                  businessId: input.notes.businessId || "",
                },
                on_hold: 0,
              },
            ],
          }
        : {}),
    };

    const order = await client.orders.create(orderPayload);

    return {
      provider: canAttachRouteTransfer ? "RAZORPAY_ROUTE" : "RAZORPAY",
      providerOrderId: order.id,
      keyId: process.env.RAZORPAY_KEY_ID!,
      amountMinor: input.amountMinor,
      currency: input.currency || "INR",
      routeTransferAttached: canAttachRouteTransfer,
      isTestMode: isRazorpayTestMode(),
    };
  }

  async createTransfer(input: TransferCreationInput): Promise<TransferCreationResult> {
    const caps = this.getCapabilities();

    if (!caps.gatewayConfigured) {
      throw new AppError("RAZORPAY_NOT_CONFIGURED", "Razorpay is not configured.", 503);
    }

    // CRITICAL: Never simulate a live bank transfer when Route isn't approved!
    if (!caps.testMode && !caps.livePayoutsEnabled) {
      throw new AppError(
        "ROUTE_APPROVAL_REQUIRED",
        "Live marketplace payouts are not enabled because Razorpay Route is not approved on this account.",
        403
      );
    }

    // If Route is enabled and we have a real payment ID + non-synthetic linked account, call Razorpay Transfers API
    if (
      caps.routeEnabled &&
      input.sourcePaymentId &&
      !input.linkedAccountId.startsWith("acc_test_")
    ) {
      const client = getRazorpayClient();
      const transfer = await client.payments.transfer(input.sourcePaymentId, {
        transfers: [
          {
            account: input.linkedAccountId,
            amount: input.amountMinor,
            currency: input.currency || "INR",
            notes: input.notes,
            on_hold: 0,
          },
        ],
      });

      const firstItem = transfer.items?.[0];
      return {
        provider: "RAZORPAY_ROUTE",
        providerTransferId: firstItem?.id || `trf_${Date.now().toString(36)}`,
        status: "PENDING",
        providerMode: caps.livePayoutsEnabled ? "LIVE_ROUTE" : "TEST_MODE",
        providerResponse: transfer as unknown as Record<string, unknown>,
      };
    }

    // Test-mode only: record a test transfer in PENDING/PROCESSING state (NEVER auto-marked as settled!)
    if (!caps.testMode) {
      throw new AppError(
        "ROUTE_APPROVAL_REQUIRED",
        "Razorpay Route linked account and approval are required for live transfers.",
        403
      );
    }

    const testTransferId = `trf_test_${crypto.randomBytes(6).toString("hex")}`;
    return {
      provider: "RAZORPAY_ROUTE",
      providerTransferId: testTransferId,
      status: "PENDING",
      providerMode: "TEST_MODE",
      providerResponse: {
        id: testTransferId,
        mode: "TEST_MODE",
        status: "pending",
        settlement_status: "pending",
        note: "Awaiting authoritative transfer.settled webhook or reconciliation; never auto-settled on submission.",
      },
    };
  }

  async fetchTransferStatus(providerTransferId: string): Promise<TransferStatusResult> {
    const caps = this.getCapabilities();
    if (providerTransferId.startsWith("trf_test_") || !caps.routeEnabled) {
      return {
        providerTransferId,
        status: "PENDING",
        providerResponse: {
          id: providerTransferId,
          status: "pending",
          settlement_status: "pending",
        },
      };
    }

    const client = getRazorpayClient();
    const trf = await client.transfers.fetch(providerTransferId);
    let status: TransferStatusResult["status"] = "PENDING";
    if (trf.status === "failed") status = "FAILED";
    else if (trf.status === "reversed" || trf.status === "partially_reversed") status = "REVERSED";
    else if (trf.settlement_status === "settled") status = "SETTLED";
    else if (trf.status === "processed") status = "PROCESSED";

    return {
      providerTransferId: trf.id,
      status,
      settlementId: trf.recipient_settlement_id || undefined,
      failureReason: trf.error?.description || trf.error?.reason || undefined,
      providerResponse: trf as unknown as Record<string, unknown>,
    };
  }

  async createRefund(input: RefundCreationInput): Promise<RefundCreationResult> {
    const caps = this.getCapabilities();
    if (!caps.gatewayConfigured) {
      throw new AppError("RAZORPAY_NOT_CONFIGURED", "Razorpay is not configured.", 503);
    }

    if (input.providerPaymentId.startsWith("pay_test_") || input.providerPaymentId.startsWith("pay_lms_")) {
      if (!caps.testMode) {
        throw new AppError("INVALID_PAYMENT_ID", "Cannot refund synthetic payment ID in live mode.", 400);
      }
      return {
        providerRefundId: `rfnd_test_${crypto.randomBytes(6).toString("hex")}`,
        status: "PROCESSED",
        providerResponse: { mode: "TEST_MODE" },
      };
    }

    const client = getRazorpayClient();
    const refund = await client.payments.refund(input.providerPaymentId, {
      amount: input.amountMinor,
      notes: input.notes,
      ...(input.reverseAllTransfers ? { reverse_all: 1 } : {}),
    } as Parameters<typeof client.payments.refund>[1]);

    return {
      providerRefundId: refund.id,
      status: refund.status === "processed" ? "PROCESSED" : refund.status === "failed" ? "FAILED" : "INITIATED",
      providerResponse: refund as unknown as Record<string, unknown>,
    };
  }
}

export function getMarketplacePaymentProvider(): MarketplacePaymentProvider {
  return new RazorpayRouteMarketplaceProvider();
}
