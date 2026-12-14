import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  getBusinessLmsAnalyticsAndEnrollments,
  manualEnrollLearnerByEmail,
  updateEnrollmentStatus,
} from "@/server/services/lms.service";

const manualEnrollSchema = z.object({
  courseId: z.string().min(1),
  email: z.string().trim().email(),
});

const patchEnrollmentSchema = z.object({
  enrollmentId: z.string().min(1),
  status: z.enum(["ACTIVE", "REVOKED", "REFUNDED"]),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("crm:read");
    const data = await getBusinessLmsAnalyticsAndEnrollments(ctx.businessId);
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/enrollments", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("crm:write");
    const body = await request.json();
    const { courseId, email } = manualEnrollSchema.parse(body);
    const enrollment = await manualEnrollLearnerByEmail(ctx.businessId, ctx.userId, courseId, email);
    return ok({ enrollment }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/enrollments", requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("crm:write");
    const body = await request.json();
    const { enrollmentId, status } = patchEnrollmentSchema.parse(body);
    const enrollment = await updateEnrollmentStatus(ctx.businessId, ctx.userId, enrollmentId, status);
    return ok({ enrollment }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/enrollments", requestId);
  }
}
