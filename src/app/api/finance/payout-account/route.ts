import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  getCreatorFinanceDashboard,
  initiateCreatorPayoutOnboarding,
  syncCreatorPayoutAccountStatus,
} from "@/server/services/marketplace-finance.service";

const onboardingSchema = z.object({
  legalBusinessName: z.string().trim().min(3).max(200),
  businessType: z
    .enum([
      "individual",
      "proprietorship",
      "partnership",
      "private_limited",
      "public_limited",
      "llp",
      "trust",
      "society",
      "ngo",
    ])
    .default("individual"),
  contactName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8).max(18),
  bankName: z.string().trim().max(120).optional(),
  accountNumberLast4OrRaw: z.string().trim().min(4).max(34).optional(),
  ifscCode: z.string().trim().min(4).max(15).optional(),
  pan: z.string().trim().max(16).optional(),
  gst: z.string().trim().max(20).optional(),
  street1: z.string().trim().max(200).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(40).optional(),
  postalCode: z.string().trim().max(16).optional(),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("payments:read");
    const data = await getCreatorFinanceDashboard(ctx.businessId);
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/finance/payout-account", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("billing:manage");
    const body = await request.json();
    const parsed = onboardingSchema.parse(body);
    const account = await initiateCreatorPayoutOnboarding(ctx.businessId, ctx.userId, parsed);
    return ok({ payoutAccount: account }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/finance/payout-account", requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("billing:manage");
    const result = await syncCreatorPayoutAccountStatus(ctx.businessId, ctx.userId);
    return ok({ payoutAccount: result }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/finance/payout-account", requestId);
  }
}
