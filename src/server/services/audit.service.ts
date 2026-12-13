import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import { AuditLog } from "@/server/models";

export async function recordAuditLog(params: {
  businessId?: string;
  actorId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  status?: "SUCCESS" | "FAILURE";
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await connectDB();
    await AuditLog.create({
      businessId: params.businessId && Types.ObjectId.isValid(params.businessId)
        ? new Types.ObjectId(params.businessId)
        : undefined,
      actorId: params.actorId && Types.ObjectId.isValid(params.actorId)
        ? new Types.ObjectId(params.actorId)
        : undefined,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      status: params.status ?? "SUCCESS",
      ipAddress: params.ipAddress,
      metadata: params.metadata,
    });
  } catch {
    // Audit logging should never crash a primary business request
  }
}
