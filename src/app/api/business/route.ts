import { updateBusinessSchema } from "@/lib/validators/auth";
import { requireTenantContext } from "@/server/auth/tenant";
import { connectDB } from "@/server/db/mongoose";
import {
  AuditLog,
  Booking,
  Business,
  Customer,
  Invoice,
  Lead,
  MediaAsset,
  Membership,
  Notification,
  Payment,
  Service,
  Staff,
  Subscription,
  Website,
} from "@/server/models";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { updateBusinessProfile } from "@/server/services/workspace.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("workspace:read");
    await connectDB();
    const business = await Business.findById(ctx.businessId).lean();
    return ok({ business }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/business", requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("workspace:manage");
    const body = await request.json();
    const parsed = updateBusinessSchema.parse(body);
    const updated = await updateBusinessProfile(ctx.businessId, ctx.userId, parsed);
    return ok({ business: updated }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/business", requestId);
  }
}

export async function DELETE(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("workspace:manage");
    await connectDB();

    const filter = { businessId: ctx.businessId };
    await Promise.all([
      Customer.deleteMany(filter),
      Lead.deleteMany(filter),
      Booking.deleteMany(filter),
      Service.deleteMany(filter),
      Staff.deleteMany(filter),
      Invoice.deleteMany(filter),
      Payment.deleteMany(filter),
      Website.deleteMany(filter),
      MediaAsset.deleteMany(filter),
      Membership.deleteMany(filter),
      Notification.deleteMany(filter),
      AuditLog.deleteMany(filter),
      Subscription.deleteMany(filter),
    ]);

    await Business.findByIdAndDelete(ctx.businessId);
    return ok({ deleted: true }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/business", requestId);
  }
}
