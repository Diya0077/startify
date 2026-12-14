import { z } from "zod";
import { requireTenantContext } from "@/server/auth/tenant";
import { assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  deleteBusinessCourse,
  deleteCourseLesson,
  deleteCourseSection,
  getBusinessCourseWithCurriculum,
  updateBusinessCourse,
  upsertCourseLesson,
  upsertCourseSection,
} from "@/server/services/lms.service";

const patchCourseSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  subtitle: z.string().trim().max(260).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  thumbnailUrl: z.string().trim().max(1000).optional(),
  previewVideoUrl: z.string().trim().max(1000).optional(),
  instructorName: z.string().trim().min(2).max(120).optional(),
  instructorBio: z.string().trim().max(600).optional(),
  priceMinor: z.number().int().min(0).optional(),
  discountedPriceMinor: z.number().int().min(0).nullable().optional(),
  durationText: z.string().trim().max(60).optional(),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]).optional(),
  category: z.string().trim().max(80).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
});

const curriculumActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("upsert_section"),
    sectionId: z.string().optional(),
    title: z.string().trim().min(1).max(160),
    order: z.number().int().min(0).optional(),
  }),
  z.object({
    action: z.literal("delete_section"),
    sectionId: z.string().min(1),
  }),
  z.object({
    action: z.literal("upsert_lesson"),
    sectionId: z.string().min(1),
    lessonId: z.string().optional(),
    title: z.string().trim().min(1).max(180),
    description: z.string().trim().max(5000).optional(),
    durationMinutes: z.number().int().min(0).max(1200).optional(),
    isFreePreview: z.boolean().optional(),
    videoUrl: z.string().trim().max(1000).optional(),
    resources: z
      .array(
        z.object({
          id: z.string().min(1),
          title: z.string().trim().min(1).max(160),
          url: z.string().trim().url().max(1000),
          type: z.enum(["PDF", "LINK", "ASSIGNMENT"]),
        })
      )
      .max(20)
      .optional(),
    quizQuestions: z
      .array(
        z.object({
          id: z.string().min(1),
          question: z.string().trim().min(1).max(400),
          options: z.array(z.string().trim().min(1)).min(2).max(6),
          correctIndex: z.number().int().min(0).max(5),
        })
      )
      .max(20)
      .optional(),
  }),
  z.object({
    action: z.literal("delete_lesson"),
    lessonId: z.string().min(1),
  }),
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ courseId: string }> }
) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("services:read");
    const { courseId } = await context.params;
    const data = await getBusinessCourseWithCurriculum(ctx.businessId, courseId);
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/courses/[courseId]", requestId);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ courseId: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("services:write");
    const { courseId } = await context.params;
    const body = await request.json();
    const parsed = patchCourseSchema.parse(body);
    const course = await updateBusinessCourse(ctx.businessId, ctx.userId, courseId, parsed);
    return ok({ course }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/courses/[courseId]", requestId);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ courseId: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("services:write");
    const { courseId } = await context.params;
    const body = await request.json();
    const parsed = curriculumActionSchema.parse(body);

    if (parsed.action === "upsert_section") {
      const section = await upsertCourseSection(ctx.businessId, courseId, parsed);
      return ok({ section }, 200, requestId);
    }
    if (parsed.action === "delete_section") {
      const res = await deleteCourseSection(ctx.businessId, courseId, parsed.sectionId);
      return ok(res, 200, requestId);
    }
    if (parsed.action === "upsert_lesson") {
      const lesson = await upsertCourseLesson(ctx.businessId, courseId, parsed.sectionId, parsed);
      return ok({ lesson }, 200, requestId);
    }
    const res = await deleteCourseLesson(ctx.businessId, courseId, parsed.lessonId);
    return ok(res, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/courses/[courseId]", requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ courseId: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("services:write");
    const { courseId } = await context.params;
    const res = await deleteBusinessCourse(ctx.businessId, ctx.userId, courseId);
    return ok(res, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/lms/courses/[courseId]", requestId);
  }
}
