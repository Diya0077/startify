import { Types } from "mongoose";
import { requireTenantContext } from "@/server/auth/tenant";
import { connectDB } from "@/server/db/mongoose";
import { Notification } from "@/server/models";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("workspace:read");
    await connectDB();
    const items = await Notification.find({
      businessId: new Types.ObjectId(ctx.businessId),
      channel: "IN_APP",
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return ok(
      { items: items.map((n) => ({ ...n, id: n._id.toString() })) },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/notifications", requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("workspace:read");
    await connectDB();
    await Notification.updateMany(
      {
        businessId: new Types.ObjectId(ctx.businessId),
        channel: "IN_APP",
        readAt: { $exists: false },
      },
      { $set: { readAt: new Date() } }
    );
    return ok({ markedRead: true }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/notifications", requestId);
  }
}
