import { z } from "zod";
import { getAuthenticatedSession } from "@/server/auth/session";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  getProtectedCoursePlayerData,
  toggleLessonCompletion,
} from "@/server/services/lms.service";

const toggleProgressSchema = z.object({
  lessonId: z.string().min(1),
  completed: z.boolean(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ courseId: string }> }
) {
  const requestId = createRequestId();
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      throw new AppError("UNAUTHORIZED", "Please sign in to access course lessons.", 401);
    }
    const { courseId } = await context.params;
    const data = await getProtectedCoursePlayerData(session.userId, courseId);
    return ok(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/learn/courses/[courseId]", requestId);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ courseId: string }> }
) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const session = await getAuthenticatedSession();
    if (!session) {
      throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
    }
    const { courseId } = await context.params;
    const body = await request.json();
    const { lessonId, completed } = toggleProgressSchema.parse(body);
    const result = await toggleLessonCompletion(session.userId, courseId, lessonId, completed);
    return ok(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/learn/courses/[courseId]", requestId);
  }
}
