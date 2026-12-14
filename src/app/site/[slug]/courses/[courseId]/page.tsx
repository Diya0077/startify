import { notFound } from "next/navigation";
import { Types } from "mongoose";
import { getAuthenticatedSession } from "@/server/auth/session";
import { connectDB, isDatabaseConfigured } from "@/server/db/mongoose";
import { CourseEnrollment } from "@/server/models";
import { getPublicCourseDetailBySlug } from "@/server/services/lms.service";
import { PublicCourseDetailClient } from "@/components/site/public-course-detail";

export const dynamic = "force-dynamic";

export default async function PublicCourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string; courseId: string }>;
}) {
  const { slug, courseId } = await params;
  if (!isDatabaseConfigured()) notFound();

  const detail = await getPublicCourseDetailBySlug(slug, courseId);
  if (!detail) notFound();

  const session = await getAuthenticatedSession().catch(() => null);
  let isEnrolled = false;

  if (session) {
    await connectDB();
    const active = await CourseEnrollment.exists({
      courseId: new Types.ObjectId(detail.course.id),
      learnerUserId: new Types.ObjectId(session.userId),
      status: { $in: ["ACTIVE", "COMPLETED"] },
    });
    isEnrolled = Boolean(active);
  }

  return (
    <PublicCourseDetailClient
      siteSlug={detail.website.slug}
      businessName={detail.website.branding.businessName}
      businessLogoUrl={detail.website.branding.logoUrl}
      businessTagline={detail.website.branding.tagline}
      primaryColor={detail.website.theme?.primaryColor || "#2563EB"}
      themeMode={detail.website.theme?.mode === "dark" ? "dark" : "light"}
      isAuthenticated={Boolean(session)}
      isEnrolled={isEnrolled}
      course={{
        id: detail.course.id,
        slug: detail.course.slug,
        title: detail.course.title,
        subtitle: detail.course.subtitle,
        description: detail.course.description,
        thumbnailUrl: detail.course.thumbnailUrl,
        previewVideoUrl: detail.course.previewVideoUrl,
        previewVideoProvider: detail.course.previewVideoProvider,
        instructorName: detail.course.instructorName,
        instructorBio: detail.course.instructorBio,
        priceMinor: detail.course.priceMinor,
        discountedPriceMinor: detail.course.discountedPriceMinor,
        currency: detail.course.currency,
        durationText: detail.course.durationText,
        level: detail.course.level,
        category: detail.course.category,
        totalLessons: detail.course.totalLessons,
      }}
      sections={detail.sections}
    />
  );
}
