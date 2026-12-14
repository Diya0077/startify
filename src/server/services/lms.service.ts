import crypto from "node:crypto";
import Razorpay from "razorpay";
import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import {
  Business,
  Course,
  CourseCertificate,
  CourseEnrollment,
  CourseLesson,
  CourseProgress,
  CoursePurchase,
  CourseSection,
  LearnerProfile,
  User,
  Website,
  WebsitePaymentConfig,
} from "@/server/models";
import { AppError } from "@/server/security/http";
import { recordAuditLog } from "@/server/services/audit.service";
import type { TemplateSampleCourse } from "@/lib/constants/website-templates";

function getEncryptionKey(): Buffer {
  const secret =
    process.env.AUTH_JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "startify-dev-secret-key-32bytes!";
  return crypto.createHash("sha256").update(secret).digest();
}

function decryptSecret(payload: string): string {
  const [ivHex, tagHex, dataHex] = payload.split(":");
  if (!ivHex || !tagHex || !dataHex) return "";
  const decipher = crypto.createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
}

export const PLATFORM_COURSE_COMMISSION_PCT = 20;

export function computeCourseRevenueSplit(amountMinor: number): {
  amountMinor: number;
  platformFeeMinor: number;
  creatorEarningMinor: number;
  commissionRatePct: number;
} {
  const safeGross = Math.max(0, Math.round(amountMinor));
  const platformFeeMinor = Math.round((safeGross * PLATFORM_COURSE_COMMISSION_PCT) / 100);
  const creatorEarningMinor = safeGross - platformFeeMinor;
  return {
    amountMinor: safeGross,
    platformFeeMinor,
    creatorEarningMinor,
    commissionRatePct: PLATFORM_COURSE_COMMISSION_PCT,
  };
}

export function detectSafeVideoProvider(rawUrl?: string): {
  provider: "YOUTUBE" | "VIMEO" | "MP4" | "NONE";
  normalizedUrl: string;
} {
  const trimmed = (rawUrl ?? "").trim();
  if (!trimmed) return { provider: "NONE", normalizedUrl: "" };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError("INVALID_VIDEO_URL", "Please enter a valid https:// video URL.", 400);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new AppError("INVALID_VIDEO_URL", "Only http/https video URLs are supported.", 400);
  }

  const host = parsed.hostname.toLowerCase();
  if (host.includes("youtube.com") || host === "youtu.be") {
    return { provider: "YOUTUBE", normalizedUrl: trimmed };
  }
  if (host.includes("vimeo.com")) {
    return { provider: "VIMEO", normalizedUrl: trimmed };
  }
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)) {
    return { provider: "MP4", normalizedUrl: trimmed };
  }
  return { provider: "MP4", normalizedUrl: trimmed };
}

function slugifyCourseTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || `course-${Date.now().toString(36)}`
  );
}

async function recalculateCourseStats(courseId: Types.ObjectId) {
  const lessons = await CourseLesson.find({ courseId }).select("durationMinutes").lean();
  const totalLessons = lessons.length;
  const totalDurationMinutes = lessons.reduce((acc, l) => acc + (l.durationMinutes || 0), 0);
  await Course.findByIdAndUpdate(courseId, {
    $set: { totalLessons, totalDurationMinutes },
  });
}

export async function listBusinessCourses(businessId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const courses = await Course.find({ businessId: bId }).sort({ createdAt: -1 }).lean();
  return courses.map((c) => ({ ...c, id: c._id.toString() }));
}

export async function getBusinessCourseWithCurriculum(businessId: string, courseId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(courseId)) throw new AppError("INVALID_ID", "Invalid course ID.", 400);
  const bId = new Types.ObjectId(businessId);
  const cId = new Types.ObjectId(courseId);

  const course = await Course.findOne({ _id: cId, businessId: bId }).lean();
  if (!course) throw new AppError("NOT_FOUND", "Course not found.", 404);

  const [sections, lessons] = await Promise.all([
    CourseSection.find({ courseId: cId, businessId: bId }).sort({ order: 1, createdAt: 1 }).lean(),
    CourseLesson.find({ courseId: cId, businessId: bId }).sort({ order: 1, createdAt: 1 }).lean(),
  ]);

  return {
    course: { ...course, id: course._id.toString() },
    sections: sections.map((s) => ({
      ...s,
      id: s._id.toString(),
      lessons: lessons
        .filter((l) => l.sectionId.toString() === s._id.toString())
        .map((l) => ({ ...l, id: l._id.toString(), sectionId: l.sectionId.toString() })),
    })),
  };
}

export async function createBusinessCourse(
  businessId: string,
  actorId: string,
  input: {
    title: string;
    subtitle?: string;
    description: string;
    thumbnailUrl?: string;
    previewVideoUrl?: string;
    instructorName: string;
    instructorBio?: string;
    priceMinor: number;
    discountedPriceMinor?: number;
    durationText?: string;
    level?: "Beginner" | "Intermediate" | "Advanced";
    category?: string;
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  }
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const baseSlug = slugifyCourseTitle(input.title);
  let slug = baseSlug;
  let suffix = 1;
  while (await Course.exists({ businessId: bId, slug })) {
    suffix += 1;
    slug = `${baseSlug}-${suffix}`;
  }

  const preview = detectSafeVideoProvider(input.previewVideoUrl);

  const course = await Course.create({
    businessId: bId,
    title: input.title.trim(),
    slug,
    subtitle: input.subtitle?.trim(),
    description: input.description.trim(),
    thumbnailUrl: input.thumbnailUrl?.trim(),
    previewVideoUrl: preview.normalizedUrl || undefined,
    previewVideoProvider: preview.provider,
    instructorName: input.instructorName.trim(),
    instructorBio: input.instructorBio?.trim(),
    priceMinor: Math.max(0, Math.round(input.priceMinor)),
    discountedPriceMinor:
      typeof input.discountedPriceMinor === "number"
        ? Math.max(0, Math.round(input.discountedPriceMinor))
        : undefined,
    durationText: input.durationText?.trim() || "Self-paced",
    level: input.level ?? "Beginner",
    category: input.category?.trim() || "General",
    status: input.status ?? "DRAFT",
  });

  await recordAuditLog({
    businessId,
    actorId,
    action: "LMS_COURSE_CREATED",
    resourceType: "Course",
    resourceId: course._id.toString(),
  });

  return { ...course.toObject(), id: course._id.toString() };
}

export async function updateBusinessCourse(
  businessId: string,
  actorId: string,
  courseId: string,
  updates: Partial<{
    title: string;
    subtitle: string;
    description: string;
    thumbnailUrl: string;
    previewVideoUrl: string;
    instructorName: string;
    instructorBio: string;
    priceMinor: number;
    discountedPriceMinor: number | null;
    durationText: string;
    level: "Beginner" | "Intermediate" | "Advanced";
    category: string;
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  }>
) {
  await connectDB();
  if (!Types.ObjectId.isValid(courseId)) throw new AppError("INVALID_ID", "Invalid course ID.", 400);
  const course = await Course.findOne({
    _id: new Types.ObjectId(courseId),
    businessId: new Types.ObjectId(businessId),
  });
  if (!course) throw new AppError("NOT_FOUND", "Course not found.", 404);

  if (typeof updates.title === "string") course.title = updates.title.trim();
  if (typeof updates.subtitle === "string") course.subtitle = updates.subtitle.trim();
  if (typeof updates.description === "string") course.description = updates.description.trim();
  if (typeof updates.thumbnailUrl === "string") course.thumbnailUrl = updates.thumbnailUrl.trim();
  if (typeof updates.previewVideoUrl === "string") {
    const preview = detectSafeVideoProvider(updates.previewVideoUrl);
    course.previewVideoUrl = preview.normalizedUrl || undefined;
    course.previewVideoProvider = preview.provider;
  }
  if (typeof updates.instructorName === "string") course.instructorName = updates.instructorName.trim();
  if (typeof updates.instructorBio === "string") course.instructorBio = updates.instructorBio.trim();
  if (typeof updates.priceMinor === "number") course.priceMinor = Math.max(0, Math.round(updates.priceMinor));
  if (updates.discountedPriceMinor === null) {
    course.discountedPriceMinor = undefined;
  } else if (typeof updates.discountedPriceMinor === "number") {
    course.discountedPriceMinor = Math.max(0, Math.round(updates.discountedPriceMinor));
  }
  if (typeof updates.durationText === "string") course.durationText = updates.durationText.trim();
  if (updates.level) course.level = updates.level;
  if (typeof updates.category === "string") course.category = updates.category.trim();
  if (updates.status) course.status = updates.status;

  await course.save();
  await recordAuditLog({
    businessId,
    actorId,
    action: "LMS_COURSE_UPDATED",
    resourceType: "Course",
    resourceId: course._id.toString(),
  });
  return { ...course.toObject(), id: course._id.toString() };
}

export async function deleteBusinessCourse(businessId: string, actorId: string, courseId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(courseId)) throw new AppError("INVALID_ID", "Invalid course ID.", 400);
  const bId = new Types.ObjectId(businessId);
  const cId = new Types.ObjectId(courseId);
  const deleted = await Course.findOneAndDelete({ _id: cId, businessId: bId }).lean();
  if (!deleted) throw new AppError("NOT_FOUND", "Course not found.", 404);

  await Promise.all([
    CourseSection.deleteMany({ courseId: cId, businessId: bId }),
    CourseLesson.deleteMany({ courseId: cId, businessId: bId }),
  ]);

  await recordAuditLog({
    businessId,
    actorId,
    action: "LMS_COURSE_DELETED",
    resourceType: "Course",
    resourceId: courseId,
  });
  return { deleted: true };
}

export async function upsertCourseSection(
  businessId: string,
  courseId: string,
  input: { sectionId?: string; title: string; order?: number }
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const cId = new Types.ObjectId(courseId);
  const exists = await Course.exists({ _id: cId, businessId: bId });
  if (!exists) throw new AppError("NOT_FOUND", "Course not found.", 404);

  if (input.sectionId && Types.ObjectId.isValid(input.sectionId)) {
    const updated = await CourseSection.findOneAndUpdate(
      { _id: new Types.ObjectId(input.sectionId), courseId: cId, businessId: bId },
      { $set: { title: input.title.trim(), ...(typeof input.order === "number" ? { order: input.order } : {}) } },
      { returnDocument: "after" }
    ).lean();
    if (!updated) throw new AppError("NOT_FOUND", "Section not found.", 404);
    return { ...updated, id: updated._id.toString() };
  }

  const count = await CourseSection.countDocuments({ courseId: cId, businessId: bId });
  const created = await CourseSection.create({
    businessId: bId,
    courseId: cId,
    title: input.title.trim(),
    order: typeof input.order === "number" ? input.order : count,
  });
  return { ...created.toObject(), id: created._id.toString() };
}

export async function deleteCourseSection(businessId: string, courseId: string, sectionId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const cId = new Types.ObjectId(courseId);
  const sId = new Types.ObjectId(sectionId);
  const deleted = await CourseSection.findOneAndDelete({ _id: sId, courseId: cId, businessId: bId }).lean();
  if (!deleted) throw new AppError("NOT_FOUND", "Section not found.", 404);
  await CourseLesson.deleteMany({ sectionId: sId, courseId: cId, businessId: bId });
  await recalculateCourseStats(cId);
  return { deleted: true };
}

export async function upsertCourseLesson(
  businessId: string,
  courseId: string,
  sectionId: string,
  input: {
    lessonId?: string;
    title: string;
    description?: string;
    durationMinutes?: number;
    isFreePreview?: boolean;
    videoUrl?: string;
    resources?: Array<{ id: string; title: string; url: string; type: "PDF" | "LINK" | "ASSIGNMENT" }>;
    quizQuestions?: Array<{ id: string; question: string; options: string[]; correctIndex: number }>;
  }
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const cId = new Types.ObjectId(courseId);
  const sId = new Types.ObjectId(sectionId);
  const secExists = await CourseSection.exists({ _id: sId, courseId: cId, businessId: bId });
  if (!secExists) throw new AppError("NOT_FOUND", "Course section not found.", 404);

  const { provider, normalizedUrl } = detectSafeVideoProvider(input.videoUrl);

  if (input.lessonId && Types.ObjectId.isValid(input.lessonId)) {
    const updated = await CourseLesson.findOneAndUpdate(
      { _id: new Types.ObjectId(input.lessonId), courseId: cId, businessId: bId },
      {
        $set: {
          sectionId: sId,
          title: input.title.trim(),
          description: input.description?.trim(),
          durationMinutes: Math.max(0, Math.round(input.durationMinutes ?? 10)),
          isFreePreview: Boolean(input.isFreePreview),
          videoUrl: normalizedUrl || undefined,
          videoProvider: provider,
          ...(Array.isArray(input.resources) ? { resources: input.resources } : {}),
          ...(Array.isArray(input.quizQuestions) ? { quizQuestions: input.quizQuestions } : {}),
        },
      },
      { returnDocument: "after" }
    ).lean();
    if (!updated) throw new AppError("NOT_FOUND", "Lesson not found.", 404);
    await recalculateCourseStats(cId);
    return { ...updated, id: updated._id.toString() };
  }

  const count = await CourseLesson.countDocuments({ sectionId: sId, courseId: cId, businessId: bId });
  const created = await CourseLesson.create({
    businessId: bId,
    courseId: cId,
    sectionId: sId,
    title: input.title.trim(),
    description: input.description?.trim(),
    order: count,
    durationMinutes: Math.max(0, Math.round(input.durationMinutes ?? 10)),
    isFreePreview: Boolean(input.isFreePreview),
    videoUrl: normalizedUrl || undefined,
    videoProvider: provider,
    resources: input.resources ?? [],
    quizQuestions: input.quizQuestions ?? [],
  });
  await recalculateCourseStats(cId);
  return { ...created.toObject(), id: created._id.toString() };
}

export async function deleteCourseLesson(businessId: string, courseId: string, lessonId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const cId = new Types.ObjectId(courseId);
  const deleted = await CourseLesson.findOneAndDelete({
    _id: new Types.ObjectId(lessonId),
    courseId: cId,
    businessId: bId,
  }).lean();
  if (!deleted) throw new AppError("NOT_FOUND", "Lesson not found.", 404);
  await recalculateCourseStats(cId);
  return { deleted: true };
}

export async function seedSampleCoursesForBusiness(
  businessId: string,
  sampleCourses: TemplateSampleCourse[]
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const existingCount = await Course.countDocuments({ businessId: bId });
  if (existingCount > 0 || sampleCourses.length === 0) return { seeded: 0 };

  let seeded = 0;
  for (const sample of sampleCourses) {
    const course = await Course.create({
      businessId: bId,
      title: sample.title,
      slug: sample.slug,
      subtitle: sample.subtitle,
      description: sample.description,
      thumbnailUrl: sample.thumbnailUrl,
      instructorName: sample.instructorName,
      priceMinor: sample.priceMinor,
      discountedPriceMinor: sample.discountedPriceMinor,
      currency: "INR",
      durationText: sample.durationText,
      level: sample.level,
      category: "Coaching",
      status: "PUBLISHED",
    });

    let secOrder = 0;
    for (const sec of sample.sections) {
      const createdSec = await CourseSection.create({
        businessId: bId,
        courseId: course._id,
        title: sec.title,
        order: secOrder++,
      });
      let lesOrder = 0;
      for (const les of sec.lessons) {
        const { provider, normalizedUrl } = detectSafeVideoProvider(les.videoUrl);
        await CourseLesson.create({
          businessId: bId,
          courseId: course._id,
          sectionId: createdSec._id,
          title: les.title,
          description: les.description,
          order: lesOrder++,
          durationMinutes: les.durationMinutes,
          isFreePreview: Boolean(les.isFreePreview),
          videoUrl: normalizedUrl || undefined,
          videoProvider: provider,
        });
      }
    }
    await recalculateCourseStats(course._id);
    seeded += 1;
  }

  return { seeded };
}

export async function getBusinessLmsAnalyticsAndEnrollments(businessId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);

  const [courses, enrollments, purchases, progressList] = await Promise.all([
    Course.find({ businessId: bId }).select("title priceMinor discountedPriceMinor status").lean(),
    CourseEnrollment.find({ businessId: bId }).sort({ createdAt: -1 }).limit(200).lean(),
    CoursePurchase.find({ businessId: bId, status: "PAID" })
      .select("courseId amountMinor platformFeeMinor creatorEarningMinor")
      .lean(),
    CourseProgress.find({ businessId: bId }).select("enrollmentId percentComplete").lean(),
  ]);

  const learnerIds = Array.from(new Set(enrollments.map((e) => e.learnerUserId.toString()))).map(
    (id) => new Types.ObjectId(id)
  );
  const learners = await User.find({ _id: { $in: learnerIds } }).select("name email").lean();

  const courseMap = new Map(courses.map((c) => [c._id.toString(), c]));
  const learnerMap = new Map(learners.map((u) => [u._id.toString(), u]));
  const progressMap = new Map(progressList.map((p) => [p.enrollmentId.toString(), p.percentComplete]));

  const getPurchaseSplit = (p: {
    amountMinor: number;
    platformFeeMinor?: number;
    creatorEarningMinor?: number;
  }) =>
    typeof p.creatorEarningMinor === "number" &&
    typeof p.platformFeeMinor === "number" &&
    p.creatorEarningMinor + p.platformFeeMinor === p.amountMinor
      ? { platformFeeMinor: p.platformFeeMinor, creatorEarningMinor: p.creatorEarningMinor }
      : computeCourseRevenueSplit(p.amountMinor);

  const totalRevenueMinor = purchases.reduce((acc, p) => acc + p.amountMinor, 0);
  const totalPlatformFeeMinor = purchases.reduce(
    (acc, p) => acc + getPurchaseSplit(p).platformFeeMinor,
    0
  );
  const totalCreatorEarningsMinor = purchases.reduce(
    (acc, p) => acc + getPurchaseSplit(p).creatorEarningMinor,
    0
  );
  const activeEnrollments = enrollments.filter((e) => e.status === "ACTIVE" || e.status === "COMPLETED");
  const uniqueStudents = new Set(activeEnrollments.map((e) => e.learnerUserId.toString())).size;
  const completedCount = enrollments.filter((e) => e.status === "COMPLETED").length;

  const courseWise = courses.map((c) => {
    const cid = c._id.toString();
    const count = activeEnrollments.filter((e) => e.courseId.toString() === cid).length;
    const rev = purchases
      .filter((p) => p.courseId.toString() === cid)
      .reduce((acc, p) => acc + p.amountMinor, 0);
    const net = purchases
      .filter((p) => p.courseId.toString() === cid)
      .reduce((acc, p) => acc + getPurchaseSplit(p).creatorEarningMinor, 0);
    return {
      id: cid,
      title: c.title,
      enrollments: count,
      revenueMinor: rev,
      creatorEarningsMinor: net,
      status: c.status,
    };
  });

  return {
    stats: {
      totalStudents: uniqueStudents,
      totalEnrollments: activeEnrollments.length,
      completedCourses: completedCount,
      totalRevenueMinor,
      totalCreatorEarningsMinor,
      totalPlatformFeeMinor,
      commissionRatePct: PLATFORM_COURSE_COMMISSION_PCT,
    },
    courseWise,
    enrollments: enrollments.map((e) => {
      const c = courseMap.get(e.courseId.toString());
      const u = learnerMap.get(e.learnerUserId.toString());
      return {
        id: e._id.toString(),
        courseId: e.courseId.toString(),
        courseTitle: c?.title ?? "Course",
        learnerUserId: e.learnerUserId.toString(),
        learnerName: u?.name ?? "Student",
        learnerEmail: u?.email ?? "",
        status: e.status,
        accessSource: e.accessSource,
        percentComplete: progressMap.get(e._id.toString()) ?? 0,
        enrolledAt: e.enrolledAt ?? e.createdAt,
      };
    }),
  };
}

export async function manualEnrollLearnerByEmail(
  businessId: string,
  actorId: string,
  courseId: string,
  email: string
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const cId = new Types.ObjectId(courseId);
  const course = await Course.findOne({ _id: cId, businessId: bId }).select("_id title").lean();
  if (!course) throw new AppError("NOT_FOUND", "Course not found.", 404);

  const learner = await User.findOne({ email: email.trim().toLowerCase() }).select("_id name email").lean();
  if (!learner) {
    throw new AppError(
      "LEARNER_NOT_FOUND",
      "No Startify user found with this email. Ask the student to create a free Startify Learner account first.",
      404
    );
  }

  const enrollment = await CourseEnrollment.findOneAndUpdate(
    { courseId: cId, learnerUserId: learner._id },
    {
      $set: {
        businessId: bId,
        status: "ACTIVE",
        accessSource: "MANUAL",
        enrolledAt: new Date(),
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await CourseProgress.findOneAndUpdate(
    { enrollmentId: enrollment._id },
    {
      $setOnInsert: {
        enrollmentId: enrollment._id,
        businessId: bId,
        courseId: cId,
        learnerUserId: learner._id,
        completedLessonIds: [],
        percentComplete: 0,
      },
    },
    { upsert: true }
  );

  await recordAuditLog({
    businessId,
    actorId,
    action: "LMS_MANUAL_ENROLL",
    resourceType: "CourseEnrollment",
    resourceId: enrollment._id.toString(),
    metadata: { courseId, learnerEmail: learner.email },
  });

  return { id: enrollment._id.toString(), learnerName: learner.name, status: enrollment.status };
}

export async function updateEnrollmentStatus(
  businessId: string,
  actorId: string,
  enrollmentId: string,
  status: "ACTIVE" | "REVOKED" | "REFUNDED"
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const enrollment = await CourseEnrollment.findOne({
    _id: new Types.ObjectId(enrollmentId),
    businessId: bId,
  });
  if (!enrollment) throw new AppError("NOT_FOUND", "Enrollment not found.", 404);

  enrollment.status = status;
  await enrollment.save();

  if (status === "REFUNDED" && enrollment.purchaseId) {
    await CoursePurchase.findByIdAndUpdate(enrollment.purchaseId, {
      $set: { status: "REFUNDED", refundedAt: new Date() },
    });
  }

  await recordAuditLog({
    businessId,
    actorId,
    action: "LMS_ENROLLMENT_STATUS_UPDATED",
    resourceType: "CourseEnrollment",
    resourceId: enrollmentId,
    metadata: { status },
  });
  return { id: enrollment._id.toString(), status: enrollment.status };
}

export async function getPublicCoursesBySiteSlug(slug: string) {
  await connectDB();
  const website = await Website.findOne({ slug: slug.trim().toLowerCase() })
    .select("businessId slug branding theme sections status")
    .lean();
  if (!website) return null;

  const courses = await Course.find({
    businessId: website.businessId,
    status: "PUBLISHED",
  })
    .sort({ createdAt: -1 })
    .lean();

  return {
    website: {
      businessId: website.businessId.toString(),
      slug: website.slug,
      branding: website.branding,
      theme: website.theme,
      status: website.status,
    },
    courses: courses.map((c) => ({ ...c, id: c._id.toString() })),
  };
}

/**
 * Public course detail: strips protected lesson videoUrl & resources unless isFreePreview === true!
 */
export async function getPublicCourseDetailBySlug(slug: string, courseIdOrSlug: string) {
  await connectDB();
  const website = await Website.findOne({ slug: slug.trim().toLowerCase() })
    .select("businessId slug branding theme status")
    .lean();
  if (!website) return null;

  const query = Types.ObjectId.isValid(courseIdOrSlug)
    ? { _id: new Types.ObjectId(courseIdOrSlug), businessId: website.businessId, status: "PUBLISHED" as const }
    : { slug: courseIdOrSlug.trim().toLowerCase(), businessId: website.businessId, status: "PUBLISHED" as const };

  const course = await Course.findOne(query).lean();
  if (!course) return null;

  const [sections, lessons] = await Promise.all([
    CourseSection.find({ courseId: course._id, businessId: website.businessId })
      .sort({ order: 1, createdAt: 1 })
      .lean(),
    CourseLesson.find({ courseId: course._id, businessId: website.businessId })
      .sort({ order: 1, createdAt: 1 })
      .lean(),
  ]);

  return {
    website: {
      businessId: website.businessId.toString(),
      slug: website.slug,
      branding: website.branding,
      theme: website.theme,
    },
    course: { ...course, id: course._id.toString() },
    sections: sections.map((s) => ({
      id: s._id.toString(),
      title: s.title,
      lessons: lessons
        .filter((l) => l.sectionId.toString() === s._id.toString())
        .map((l) => ({
          id: l._id.toString(),
          title: l.title,
          durationMinutes: l.durationMinutes,
          isFreePreview: l.isFreePreview,
          // Strictly strip protected video & resource URLs from public responses!
          videoUrl: l.isFreePreview ? l.videoUrl : undefined,
          videoProvider: l.isFreePreview ? l.videoProvider : "NONE",
          description: l.isFreePreview ? l.description : undefined,
        })),
    })),
  };
}

export async function enrollFreeCourse(learnerUserId: string, courseId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(courseId)) throw new AppError("INVALID_ID", "Invalid course ID.", 400);

  const course = await Course.findOne({
    _id: new Types.ObjectId(courseId),
    status: "PUBLISHED",
  }).lean();
  if (!course) throw new AppError("NOT_FOUND", "Published course not found.", 404);

  const effectivePriceMinor =
    typeof course.discountedPriceMinor === "number" ? course.discountedPriceMinor : course.priceMinor;
  if (effectivePriceMinor > 0) {
    throw new AppError("PAYMENT_REQUIRED", "This course requires payment before enrollment.", 402);
  }

  const lId = new Types.ObjectId(learnerUserId);
  const existing = await CourseEnrollment.findOne({ courseId: course._id, learnerUserId: lId }).lean();
  if (existing && (existing.status === "ACTIVE" || existing.status === "COMPLETED")) {
    return { enrollmentId: existing._id.toString(), status: existing.status };
  }

  const idempotencyKey = `free-${course._id.toString()}-${learnerUserId}`;
  const purchase = await CoursePurchase.findOneAndUpdate(
    { idempotencyKey },
    {
      $setOnInsert: {
        businessId: course.businessId,
        courseId: course._id,
        learnerUserId: lId,
        amountMinor: 0,
        currency: course.currency || "INR",
        method: "FREE",
        idempotencyKey,
        status: "PAID",
        paidAt: new Date(),
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  const enrollment = await CourseEnrollment.findOneAndUpdate(
    { courseId: course._id, learnerUserId: lId },
    {
      $set: {
        businessId: course.businessId,
        purchaseId: purchase._id,
        status: "ACTIVE",
        accessSource: "FREE",
        enrolledAt: new Date(),
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await CourseProgress.findOneAndUpdate(
    { enrollmentId: enrollment._id },
    {
      $setOnInsert: {
        enrollmentId: enrollment._id,
        businessId: course.businessId,
        courseId: course._id,
        learnerUserId: lId,
        completedLessonIds: [],
        percentComplete: 0,
      },
    },
    { upsert: true }
  );

  return { enrollmentId: enrollment._id.toString(), status: enrollment.status };
}

export async function createPaidCourseOrder(
  learnerUserId: string,
  courseId: string,
  idempotencyKey: string
) {
  await connectDB();
  if (!Types.ObjectId.isValid(courseId)) throw new AppError("INVALID_ID", "Invalid course ID.", 400);

  const course = await Course.findOne({
    _id: new Types.ObjectId(courseId),
    status: "PUBLISHED",
  }).lean();
  if (!course) throw new AppError("NOT_FOUND", "Published course not found.", 404);

  const amountMinor =
    typeof course.discountedPriceMinor === "number" ? course.discountedPriceMinor : course.priceMinor;
  if (amountMinor <= 0) {
    return enrollFreeCourse(learnerUserId, courseId);
  }

  const lId = new Types.ObjectId(learnerUserId);
  const activeEnrollment = await CourseEnrollment.findOne({
    courseId: course._id,
    learnerUserId: lId,
    status: { $in: ["ACTIVE", "COMPLETED"] },
  }).lean();
  if (activeEnrollment) {
    return { alreadyEnrolled: true, enrollmentId: activeEnrollment._id.toString() };
  }

  const existingPurchase = await CoursePurchase.findOne({ idempotencyKey }).lean();
  if (existingPurchase?.razorpayOrderId) {
    const bizPay = await WebsitePaymentConfig.findOne({ businessId: course.businessId }).lean();
    const keyId = bizPay?.razorpay?.enabled ? bizPay.razorpay.keyId : process.env.RAZORPAY_KEY_ID;
    return {
      orderId: existingPurchase.razorpayOrderId,
      amountMinor: existingPurchase.amountMinor,
      currency: existingPurchase.currency,
      keyId: keyId ?? "",
      purchaseId: existingPurchase._id.toString(),
    };
  }

  const bizPay = await WebsitePaymentConfig.findOne({ businessId: course.businessId }).select(
    "+razorpay.keySecretEncrypted"
  );

  let keyId = "";
  let keySecret = "";
  if (bizPay?.razorpay?.enabled && bizPay.razorpay.keyId && bizPay.razorpay.keySecretEncrypted) {
    keyId = bizPay.razorpay.keyId;
    keySecret = decryptSecret(bizPay.razorpay.keySecretEncrypted);
  } else if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    keyId = process.env.RAZORPAY_KEY_ID;
    keySecret = process.env.RAZORPAY_KEY_SECRET;
  } else {
    throw new AppError(
      "PAYMENT_NOT_CONFIGURED",
      "Online Razorpay checkout is not configured for this business yet.",
      400
    );
  }

  const client = new Razorpay({ key_id: keyId, key_secret: keySecret });
  const order = await client.orders.create({
    amount: amountMinor,
    currency: course.currency || "INR",
    receipt: `CRS-${course._id.toString().slice(-6)}-${Date.now().toString(36)}`,
    notes: {
      flow: "LMS_COURSE_PURCHASE",
      businessId: course.businessId.toString(),
      courseId: course._id.toString(),
      learnerUserId,
    },
  });

  const split = computeCourseRevenueSplit(amountMinor);
  const purchase = await CoursePurchase.create({
    businessId: course.businessId,
    courseId: course._id,
    learnerUserId: lId,
    amountMinor: split.amountMinor,
    platformFeeMinor: split.platformFeeMinor,
    creatorEarningMinor: split.creatorEarningMinor,
    commissionRatePct: split.commissionRatePct,
    currency: course.currency || "INR",
    method: "RAZORPAY",
    razorpayOrderId: order.id,
    idempotencyKey,
    status: "CREATED",
  });

  await CourseEnrollment.findOneAndUpdate(
    { courseId: course._id, learnerUserId: lId },
    {
      $set: {
        businessId: course.businessId,
        purchaseId: purchase._id,
        status: "PENDING",
        accessSource: "RAZORPAY",
      },
    },
    { upsert: true }
  );

  return {
    keyId,
    orderId: order.id,
    amountMinor,
    currency: course.currency || "INR",
    purchaseId: purchase._id.toString(),
  };
}

export async function verifyPaidCourseEnrollment(
  learnerUserId: string,
  input: {
    courseId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }
) {
  await connectDB();
  const lId = new Types.ObjectId(learnerUserId);
  const purchase = await CoursePurchase.findOne({
    razorpayOrderId: input.razorpayOrderId,
    courseId: new Types.ObjectId(input.courseId),
    learnerUserId: lId,
  });

  if (!purchase) {
    throw new AppError("NOT_FOUND", "Course purchase order not found.", 404);
  }

  const bizPay = await WebsitePaymentConfig.findOne({ businessId: purchase.businessId }).select(
    "+razorpay.keySecretEncrypted"
  );

  let keySecret = "";
  if (bizPay?.razorpay?.enabled && bizPay.razorpay.keySecretEncrypted) {
    keySecret = decryptSecret(bizPay.razorpay.keySecretEncrypted);
  } else if (process.env.RAZORPAY_KEY_SECRET) {
    keySecret = process.env.RAZORPAY_KEY_SECRET;
  }

  if (!keySecret) {
    throw new AppError("PAYMENT_NOT_CONFIGURED", "Razorpay secret is not configured.", 400);
  }

  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${input.razorpayOrderId}|${input.razorpayPaymentId}`)
    .digest("hex");

  if (expected !== input.razorpaySignature) {
    purchase.status = "FAILED";
    await purchase.save();
    throw new AppError("INVALID_SIGNATURE", "Payment signature verification failed.", 400);
  }

  if (purchase.status !== "PAID") {
    purchase.status = "PAID";
    purchase.razorpayPaymentId = input.razorpayPaymentId;
    purchase.paidAt = new Date();
    await purchase.save();
  }

  const enrollment = await CourseEnrollment.findOneAndUpdate(
    { courseId: purchase.courseId, learnerUserId: lId },
    {
      $set: {
        businessId: purchase.businessId,
        purchaseId: purchase._id,
        status: "ACTIVE",
        accessSource: "RAZORPAY",
        enrolledAt: new Date(),
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await CourseProgress.findOneAndUpdate(
    { enrollmentId: enrollment._id },
    {
      $setOnInsert: {
        enrollmentId: enrollment._id,
        businessId: purchase.businessId,
        courseId: purchase.courseId,
        learnerUserId: lId,
        completedLessonIds: [],
        percentComplete: 0,
      },
    },
    { upsert: true }
  );

  return { enrollmentId: enrollment._id.toString(), status: enrollment.status };
}

export async function getLearnerDashboardData(learnerUserId: string) {
  await connectDB();
  const lId = new Types.ObjectId(learnerUserId);

  const [enrollments, purchases, progressDocs, certificates, profile] = await Promise.all([
    CourseEnrollment.find({
      learnerUserId: lId,
      status: { $in: ["ACTIVE", "COMPLETED"] },
    })
      .sort({ lastAccessedAt: -1, enrolledAt: -1 })
      .lean(),
    CoursePurchase.find({ learnerUserId: lId }).sort({ createdAt: -1 }).limit(50).lean(),
    CourseProgress.find({ learnerUserId: lId }).lean(),
    CourseCertificate.find({ learnerUserId: lId }).lean(),
    LearnerProfile.findOne({ userId: lId }).lean(),
  ]);

  const courseIds = Array.from(
    new Set([...enrollments.map((e) => e.courseId.toString()), ...purchases.map((p) => p.courseId.toString())])
  ).map((id) => new Types.ObjectId(id));

  const businessIds = Array.from(
    new Set([
      ...enrollments.map((e) => e.businessId.toString()),
      ...purchases.map((p) => p.businessId.toString()),
    ])
  ).map((id) => new Types.ObjectId(id));

  const [courses, businesses, websites] = await Promise.all([
    Course.find({ _id: { $in: courseIds } }).lean(),
    Business.find({ _id: { $in: businessIds } }).select("name slug").lean(),
    Website.find({ businessId: { $in: businessIds } }).select("businessId slug branding theme").lean(),
  ]);

  const courseMap = new Map(courses.map((c) => [c._id.toString(), c]));
  const bizMap = new Map(businesses.map((b) => [b._id.toString(), b]));
  const webMap = new Map(websites.map((w) => [w.businessId.toString(), w]));
  const progressMap = new Map(progressDocs.map((p) => [p.enrollmentId.toString(), p]));
  const certMap = new Map(certificates.map((c) => [c.enrollmentId.toString(), c]));

  return {
    profile: profile ?? { headline: "", bio: "", phone: "" },
    enrollments: enrollments.map((e) => {
      const c = courseMap.get(e.courseId.toString());
      const b = bizMap.get(e.businessId.toString());
      const w = webMap.get(e.businessId.toString());
      const prog = progressMap.get(e._id.toString());
      const cert = certMap.get(e._id.toString());
      return {
        enrollmentId: e._id.toString(),
        courseId: e.courseId.toString(),
        courseTitle: c?.title ?? "Course",
        courseThumbnail: c?.thumbnailUrl,
        instructorName: c?.instructorName ?? "",
        totalLessons: c?.totalLessons ?? 0,
        businessId: e.businessId.toString(),
        businessName: w?.branding?.businessName || b?.name || "Academy",
        businessSlug: w?.slug || b?.slug || "",
        businessLogoUrl: w?.branding?.logoUrl,
        businessTagline: w?.branding?.tagline,
        primaryColor: w?.theme?.primaryColor || "#2563EB",
        themeMode: w?.theme?.mode === "dark" ? "dark" : "light",
        status: e.status,
        percentComplete: prog?.percentComplete ?? 0,
        lastLessonId: prog?.lastLessonId,
        lastAccessedAt: e.lastAccessedAt ?? e.enrolledAt ?? e.createdAt,
        certificateCode: cert?.certificateCode,
        certificateIssuedAt: cert?.issuedAt ?? e.completedAt,
      };
    }),
    purchases: purchases.map((p) => {
      const c = courseMap.get(p.courseId.toString());
      const b = bizMap.get(p.businessId.toString());
      const w = webMap.get(p.businessId.toString());
      return {
        id: p._id.toString(),
        courseTitle: c?.title ?? "Course",
        businessName: w?.branding?.businessName || b?.name || "Academy",
        amountMinor: p.amountMinor,
        currency: p.currency,
        method: p.method,
        status: p.status,
        createdAt: p.createdAt,
      };
    }),
  };
}

/**
 * Server-side protected Course Player entitlement check.
 * Rejects unauthenticated users, unpublished courses, and non-active enrollments.
 */
export async function getProtectedCoursePlayerData(learnerUserId: string, courseId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(courseId)) throw new AppError("INVALID_ID", "Invalid course ID.", 400);
  const cId = new Types.ObjectId(courseId);
  const lId = new Types.ObjectId(learnerUserId);

  const course = await Course.findById(cId).lean();
  if (!course || course.status !== "PUBLISHED") {
    throw new AppError("NOT_FOUND", "Published course not found.", 404);
  }

  const enrollment = await CourseEnrollment.findOne({
    courseId: cId,
    businessId: course.businessId,
    learnerUserId: lId,
  });

  if (!enrollment || (enrollment.status !== "ACTIVE" && enrollment.status !== "COMPLETED")) {
    throw new AppError(
      "ENROLLMENT_REQUIRED",
      "You do not have an active enrollment for this course.",
      403
    );
  }

  enrollment.lastAccessedAt = new Date();
  await enrollment.save();

  const [business, website, sections, lessons, progress] = await Promise.all([
    Business.findById(course.businessId).select("name slug").lean(),
    Website.findOne({ businessId: course.businessId }).select("slug branding theme").lean(),
    CourseSection.find({ courseId: cId, businessId: course.businessId }).sort({ order: 1 }).lean(),
    CourseLesson.find({ courseId: cId, businessId: course.businessId }).sort({ order: 1 }).lean(),
    CourseProgress.findOne({ enrollmentId: enrollment._id }).lean(),
  ]);

  return {
    business: {
      id: course.businessId.toString(),
      name: website?.branding?.businessName || business?.name || "Academy",
      slug: website?.slug || business?.slug || "",
      logoUrl: website?.branding?.logoUrl,
      primaryColor: website?.theme?.primaryColor || "#2563EB",
    },
    course: { ...course, id: course._id.toString() },
    enrollment: {
      id: enrollment._id.toString(),
      status: enrollment.status,
    },
    progress: {
      completedLessonIds: progress?.completedLessonIds ?? [],
      lastLessonId: progress?.lastLessonId,
      percentComplete: progress?.percentComplete ?? 0,
    },
    sections: sections.map((s) => ({
      id: s._id.toString(),
      title: s.title,
      lessons: lessons
        .filter((l) => l.sectionId.toString() === s._id.toString())
        .map((l) => ({ ...l, id: l._id.toString(), sectionId: l.sectionId.toString() })),
    })),
  };
}

export async function toggleLessonCompletion(
  learnerUserId: string,
  courseId: string,
  lessonId: string,
  completed: boolean
) {
  await connectDB();
  if (!Types.ObjectId.isValid(courseId) || !Types.ObjectId.isValid(lessonId)) {
    throw new AppError("INVALID_ID", "Invalid course or lesson ID.", 400);
  }
  const cId = new Types.ObjectId(courseId);
  const lId = new Types.ObjectId(learnerUserId);

  const course = await Course.findById(cId).select("businessId status").lean();
  if (!course || course.status !== "PUBLISHED") {
    throw new AppError("NOT_FOUND", "Published course not found.", 404);
  }

  const enrollment = await CourseEnrollment.findOne({
    courseId: cId,
    businessId: course.businessId,
    learnerUserId: lId,
    status: { $in: ["ACTIVE", "COMPLETED"] },
  });
  if (!enrollment) {
    throw new AppError("ENROLLMENT_REQUIRED", "Active enrollment required.", 403);
  }

  const lessonExists = await CourseLesson.exists({
    _id: new Types.ObjectId(lessonId),
    courseId: cId,
    businessId: course.businessId,
  });
  if (!lessonExists) {
    throw new AppError("NOT_FOUND", "Lesson not found in this course.", 404);
  }

  const totalLessons = await CourseLesson.countDocuments({
    courseId: cId,
    businessId: course.businessId,
  });

  const progress = await CourseProgress.findOneAndUpdate(
    { enrollmentId: enrollment._id },
    {
      $setOnInsert: {
        enrollmentId: enrollment._id,
        businessId: course.businessId,
        courseId: cId,
        learnerUserId: lId,
      },
      $set: { lastLessonId: lessonId },
    },
    { upsert: true, returnDocument: "after" }
  );

  const setIds = new Set(progress.completedLessonIds ?? []);
  if (completed) {
    setIds.add(lessonId);
  } else {
    setIds.delete(lessonId);
  }
  const nextIds = Array.from(setIds);
  const percentComplete =
    totalLessons > 0 ? Math.min(100, Math.round((nextIds.length / totalLessons) * 100)) : 0;

  progress.completedLessonIds = nextIds;
  progress.percentComplete = percentComplete;
  await progress.save();

  if (percentComplete === 100 && enrollment.status !== "COMPLETED") {
    enrollment.status = "COMPLETED";
    enrollment.completedAt = new Date();
    await enrollment.save();

    await CourseCertificate.findOneAndUpdate(
      { enrollmentId: enrollment._id },
      {
        $setOnInsert: {
          enrollmentId: enrollment._id,
          businessId: course.businessId,
          courseId: cId,
          learnerUserId: lId,
          certificateCode: `STFY-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
          issuedAt: new Date(),
        },
      },
      { upsert: true }
    );
  }

  return {
    completedLessonIds: nextIds,
    percentComplete,
    enrollmentStatus: enrollment.status,
  };
}

/**
 * Idempotent Razorpay webhook handler for LMS course payments and refunds.
 * Called inside processRazorpayWebhook after signature verification & duplicate check.
 */
export async function processLmsRazorpayWebhookEvent(params: {
  eventType: string;
  paymentId?: string;
  orderId?: string;
  refundPaymentId?: string;
  notes?: Record<string, string>;
}) {
  await connectDB();

  if (
    params.eventType === "payment.captured" &&
    params.notes?.flow === "LMS_COURSE_PURCHASE" &&
    params.orderId &&
    params.paymentId
  ) {
    const purchase = await CoursePurchase.findOne({ razorpayOrderId: params.orderId });
    if (!purchase) return { handled: false };

    if (purchase.status !== "PAID") {
      purchase.status = "PAID";
      purchase.razorpayPaymentId = params.paymentId;
      purchase.paidAt = new Date();
      await purchase.save();
    }

    const enrollment = await CourseEnrollment.findOneAndUpdate(
      { courseId: purchase.courseId, learnerUserId: purchase.learnerUserId },
      {
        $set: {
          businessId: purchase.businessId,
          purchaseId: purchase._id,
          status: "ACTIVE",
          accessSource: "RAZORPAY",
          enrolledAt: new Date(),
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    await CourseProgress.findOneAndUpdate(
      { enrollmentId: enrollment._id },
      {
        $setOnInsert: {
          enrollmentId: enrollment._id,
          businessId: purchase.businessId,
          courseId: purchase.courseId,
          learnerUserId: purchase.learnerUserId,
          completedLessonIds: [],
          percentComplete: 0,
        },
      },
      { upsert: true }
    );

    return { handled: true, enrollmentId: enrollment._id.toString() };
  }

  if (params.eventType === "refund.processed") {
    const paymentId = params.refundPaymentId || params.paymentId;
    if (!paymentId) return { handled: false };

    const purchase = await CoursePurchase.findOne({ razorpayPaymentId: paymentId });
    if (!purchase) return { handled: false };

    purchase.status = "REFUNDED";
    purchase.refundedAt = new Date();
    await purchase.save();

    await CourseEnrollment.findOneAndUpdate(
      { courseId: purchase.courseId, learnerUserId: purchase.learnerUserId },
      { $set: { status: "REFUNDED" } }
    );

    return { handled: true, refundedPurchaseId: purchase._id.toString() };
  }

  return { handled: false };
}
