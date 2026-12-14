import { Schema, model, models, type Document, type Model, type Types } from "mongoose";

export interface ILearnerProfile extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  headline?: string;
  bio?: string;
  phone?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LearnerProfileSchema = new Schema<ILearnerProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    headline: { type: String, trim: true, maxlength: 140 },
    bio: { type: String, trim: true, maxlength: 1000 },
    phone: { type: String, trim: true, maxlength: 32 },
  },
  { timestamps: true }
);

export interface ICourse extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  title: string;
  slug: string;
  subtitle?: string;
  description: string;
  thumbnailUrl?: string;
  previewVideoUrl?: string;
  previewVideoProvider?: "YOUTUBE" | "VIMEO" | "MP4" | "NONE";
  instructorName: string;
  instructorBio?: string;
  priceMinor: number;
  discountedPriceMinor?: number;
  currency: string;
  durationText: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  category: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  totalLessons: number;
  totalDurationMinutes: number;
  createdAt: Date;
  updatedAt: Date;
}

const CourseSchema = new Schema<ICourse>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
    subtitle: { type: String, trim: true, maxlength: 260 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    thumbnailUrl: { type: String, trim: true, maxlength: 1000 },
    previewVideoUrl: { type: String, trim: true, maxlength: 1000 },
    previewVideoProvider: { type: String, enum: ["YOUTUBE", "VIMEO", "MP4", "NONE"], default: "NONE" },
    instructorName: { type: String, required: true, trim: true, maxlength: 120 },
    instructorBio: { type: String, trim: true, maxlength: 600 },
    priceMinor: { type: Number, required: true, min: 0, default: 0 },
    discountedPriceMinor: { type: Number, min: 0 },
    currency: { type: String, default: "INR", maxlength: 10 },
    durationText: { type: String, default: "Self-paced", maxlength: 60 },
    level: { type: String, enum: ["Beginner", "Intermediate", "Advanced"], default: "Beginner" },
    category: { type: String, default: "General", trim: true, maxlength: 80 },
    status: { type: String, enum: ["DRAFT", "PUBLISHED", "ARCHIVED"], default: "DRAFT", index: true },
    totalLessons: { type: Number, default: 0 },
    totalDurationMinutes: { type: Number, default: 0 },
  },
  { timestamps: true }
);

CourseSchema.index({ businessId: 1, slug: 1 }, { unique: true });
CourseSchema.index({ businessId: 1, status: 1, createdAt: -1 });

export interface ICourseSection extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  courseId: Types.ObjectId;
  title: string;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const CourseSectionSchema = new Schema<ICourseSection>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    order: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

CourseSectionSchema.index({ courseId: 1, order: 1 });

export interface ILessonResource {
  id: string;
  title: string;
  url: string;
  type: "PDF" | "LINK" | "ASSIGNMENT";
}

export interface ILessonQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
}

export interface ICourseLesson extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  courseId: Types.ObjectId;
  sectionId: Types.ObjectId;
  title: string;
  description?: string;
  order: number;
  durationMinutes: number;
  isFreePreview: boolean;
  videoUrl?: string;
  videoProvider: "YOUTUBE" | "VIMEO" | "MP4" | "NONE";
  resources: ILessonResource[];
  quizQuestions: ILessonQuizQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

const CourseLessonSchema = new Schema<ICourseLesson>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: "CourseSection", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, trim: true, maxlength: 5000 },
    order: { type: Number, required: true, default: 0 },
    durationMinutes: { type: Number, default: 10, min: 0 },
    isFreePreview: { type: Boolean, default: false },
    videoUrl: { type: String, trim: true, maxlength: 1000 },
    videoProvider: { type: String, enum: ["YOUTUBE", "VIMEO", "MP4", "NONE"], default: "NONE" },
    resources: {
      type: [
        {
          id: { type: String, required: true },
          title: { type: String, required: true, maxlength: 160 },
          url: { type: String, required: true, maxlength: 1000 },
          type: { type: String, enum: ["PDF", "LINK", "ASSIGNMENT"], default: "LINK" },
        },
      ],
      default: [],
    },
    quizQuestions: {
      type: [
        {
          id: { type: String, required: true },
          question: { type: String, required: true, maxlength: 400 },
          options: { type: [String], default: [] },
          correctIndex: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

CourseLessonSchema.index({ courseId: 1, sectionId: 1, order: 1 });

export interface ICoursePurchase extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  courseId: Types.ObjectId;
  learnerUserId: Types.ObjectId;
  amountMinor: number;
  platformFeeMinor: number;
  creatorEarningMinor: number;
  commissionRatePct: number;
  currency: string;
  method: "FREE" | "RAZORPAY" | "MANUAL";
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  idempotencyKey: string;
  status: "CREATED" | "PAID" | "FAILED" | "REFUNDED";
  paidAt?: Date;
  refundedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CoursePurchaseSchema = new Schema<ICoursePurchase>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    learnerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amountMinor: { type: Number, required: true, min: 0 },
    platformFeeMinor: { type: Number, default: 0, min: 0 },
    creatorEarningMinor: { type: Number, default: 0, min: 0 },
    commissionRatePct: { type: Number, default: 20, min: 0, max: 100 },
    currency: { type: String, default: "INR" },
    method: { type: String, enum: ["FREE", "RAZORPAY", "MANUAL"], required: true },
    razorpayOrderId: { type: String, sparse: true, unique: true },
    razorpayPaymentId: { type: String, sparse: true },
    idempotencyKey: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ["CREATED", "PAID", "FAILED", "REFUNDED"],
      default: "CREATED",
      index: true,
    },
    paidAt: { type: Date },
    refundedAt: { type: Date },
  },
  { timestamps: true }
);

CoursePurchaseSchema.index({ businessId: 1, createdAt: -1 });

export interface ICourseEnrollment extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  courseId: Types.ObjectId;
  learnerUserId: Types.ObjectId;
  purchaseId?: Types.ObjectId;
  status: "PENDING" | "ACTIVE" | "COMPLETED" | "REFUNDED" | "REVOKED";
  accessSource: "FREE" | "RAZORPAY" | "MANUAL";
  enrolledAt?: Date;
  completedAt?: Date;
  lastAccessedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CourseEnrollmentSchema = new Schema<ICourseEnrollment>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    learnerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    purchaseId: { type: Schema.Types.ObjectId, ref: "CoursePurchase" },
    status: {
      type: String,
      enum: ["PENDING", "ACTIVE", "COMPLETED", "REFUNDED", "REVOKED"],
      default: "PENDING",
      index: true,
    },
    accessSource: { type: String, enum: ["FREE", "RAZORPAY", "MANUAL"], required: true },
    enrolledAt: { type: Date },
    completedAt: { type: Date },
    lastAccessedAt: { type: Date },
  },
  { timestamps: true }
);

CourseEnrollmentSchema.index({ courseId: 1, learnerUserId: 1 }, { unique: true });
CourseEnrollmentSchema.index({ businessId: 1, status: 1 });
CourseEnrollmentSchema.index({ learnerUserId: 1, status: 1 });

export interface ICourseProgress extends Document {
  _id: Types.ObjectId;
  enrollmentId: Types.ObjectId;
  businessId: Types.ObjectId;
  courseId: Types.ObjectId;
  learnerUserId: Types.ObjectId;
  completedLessonIds: string[];
  lastLessonId?: string;
  percentComplete: number;
  createdAt: Date;
  updatedAt: Date;
}

const CourseProgressSchema = new Schema<ICourseProgress>(
  {
    enrollmentId: { type: Schema.Types.ObjectId, ref: "CourseEnrollment", required: true, unique: true },
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    learnerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    completedLessonIds: { type: [String], default: [] },
    lastLessonId: { type: String },
    percentComplete: { type: Number, default: 0, min: 0, max: 100 },
  },
  { timestamps: true }
);

export interface ICourseCertificate extends Document {
  _id: Types.ObjectId;
  enrollmentId: Types.ObjectId;
  businessId: Types.ObjectId;
  courseId: Types.ObjectId;
  learnerUserId: Types.ObjectId;
  certificateCode: string;
  issuedAt: Date;
}

const CourseCertificateSchema = new Schema<ICourseCertificate>(
  {
    enrollmentId: { type: Schema.Types.ObjectId, ref: "CourseEnrollment", required: true, unique: true },
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    learnerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    certificateCode: { type: String, required: true, unique: true },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const LearnerProfile: Model<ILearnerProfile> =
  models.LearnerProfile || model<ILearnerProfile>("LearnerProfile", LearnerProfileSchema);

export const Course: Model<ICourse> =
  models.Course || model<ICourse>("Course", CourseSchema);

export const CourseSection: Model<ICourseSection> =
  models.CourseSection || model<ICourseSection>("CourseSection", CourseSectionSchema);

export const CourseLesson: Model<ICourseLesson> =
  models.CourseLesson || model<ICourseLesson>("CourseLesson", CourseLessonSchema);

export const CoursePurchase: Model<ICoursePurchase> =
  models.CoursePurchase || model<ICoursePurchase>("CoursePurchase", CoursePurchaseSchema);

export const CourseEnrollment: Model<ICourseEnrollment> =
  models.CourseEnrollment || model<ICourseEnrollment>("CourseEnrollment", CourseEnrollmentSchema);

export const CourseProgress: Model<ICourseProgress> =
  models.CourseProgress || model<ICourseProgress>("CourseProgress", CourseProgressSchema);

export const CourseCertificate: Model<ICourseCertificate> =
  models.CourseCertificate || model<ICourseCertificate>("CourseCertificate", CourseCertificateSchema);
