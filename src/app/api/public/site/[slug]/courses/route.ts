import { handleApiError, ok, AppError } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import {
  getPublicCourseDetailBySlug,
  getPublicCoursesBySiteSlug,
} from "@/server/services/lms.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const requestId = createRequestId();
  try {
    const { slug } = await context.params;
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get("course");

    if (courseId) {
      const detail = await getPublicCourseDetailBySlug(slug, courseId);
      if (!detail) {
        throw new AppError("NOT_FOUND", "Course not found.", 404);
      }
      return ok(detail, 200, requestId);
    }

    const listing = await getPublicCoursesBySiteSlug(slug);
    if (!listing) {
      throw new AppError("NOT_FOUND", "Website not found.", 404);
    }
    return ok(listing, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/public/site/[slug]/courses", requestId);
  }
}
