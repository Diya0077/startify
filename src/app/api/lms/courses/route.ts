import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { getBusinessEntitlements } from "@/server/services/entitlement.service";
import { createBusinessCourse, listBusinessCourses } from "@/server/services/lms.service";

const createCourseSchema = z.object({
  title: z.string().trim().min(3).max(160),
  subtitle: z.string().trim().max(260).optional(),
  description: z.string().trim().min(10).max(5000),
  thumbnailUrl: z.string().trim().max(1000).optional(),
  previewVideoUrl: z.string().trim().max(1000).optional(),
  instructorName: z.string().trim().min(2).max(120),
  instructorBio: z.string().trim().max(600).optional(),
  priceMinor: z.number().int().min(0).default(0),
  discountedPriceMinor: z.number().int().min(0).optional(),
  durationText: z.string().trim().max(60).optional(),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]).optional(),
  category: z.string().trim().max(80).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("services:read");
    const [courses, entitlement] = await Promise.all([
      listBusinessCourses(ctx.businessId),
      getBusinessEntitlements(ctx.businessId),
    ]);
    return ok(
      {
        courses,
        courseLimit: {
          planId: entitlement.planId,
          used: courses.length,
          max: entitlement.entitlements.maxCourses,
        },
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/lms/courses", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("services:write");
    const body = await request.json();
    const parsed = createCourseSchema.parse(body);
    const course = await createBusinessCourse(ctx.businessId, ctx.userId, parsed);
    return ok({ course }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/courses", requestId);
  }
}
