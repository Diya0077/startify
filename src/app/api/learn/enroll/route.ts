import { z } from "zod";
import { getAuthenticatedSession } from "@/server/auth/session";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  createPaidCourseOrder,
  verifyPaidCourseEnrollment,
} from "@/server/services/lms.service";

const enrollOrderSchema = z.object({
  courseId: z.string().min(1),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

const verifyEnrollmentSchema = z.object({
  courseId: z.string().min(1),
  razorpayOrderId: z.string().trim().min(3),
  razorpayPaymentId: z.string().trim().min(3),
  razorpaySignature: z.string().trim().min(10),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const session = await getAuthenticatedSession();
    if (!session) {
      throw new AppError("UNAUTHORIZED", "Please sign in as a Startify learner to enroll.", 401);
    }
    const body = await request.json();
    const parsed = enrollOrderSchema.parse(body);
    const idempotencyKey =
      parsed.idempotencyKey || `enroll-${parsed.courseId}-${session.userId}-${Date.now()}`;

    const result = await createPaidCourseOrder(session.userId, parsed.courseId, idempotencyKey);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/learn/enroll", requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const session = await getAuthenticatedSession();
    if (!session) {
      throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
    }
    const body = await request.json();
    const parsed = verifyEnrollmentSchema.parse(body);
    const result = await verifyPaidCourseEnrollment(session.userId, parsed);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/learn/enroll", requestId);
  }
}
