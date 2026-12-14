import { Schema, model, models, type Document, type Model, type Types } from "mongoose";
import type { LayoutTree } from "@/lib/constants/elementor-tree";

export interface IWebsite extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  slug: string;
  templateId: string;
  theme: {
    primaryColor: string;
    mode: "light" | "dark";
    fontStyle: "modern" | "editorial" | "minimal";
  };
  branding: {
    businessName: string;
    tagline?: string;
    logoUrl?: string;
    coverUrl?: string;
    whatsappNumber?: string;
    googleMapsUrl?: string;
    email?: string;
    phone?: string;
    address?: string;
  };
  sections: {
    navbar?: {
      showLogo: boolean;
      showTagline: boolean;
      sticky: boolean;
      showThemeToggle: boolean;
      showWhatsappCta: boolean;
      showCta?: boolean;
      ctaLabel: string;
      ctaHref?: string;
      buttons?: Array<{ id: string; label: string; href: string; variant?: "solid" | "outline" }>;
      links: Array<{ id: string; label: string; href: string }>;
    };
    hero: {
      headline: string;
      subheadline: string;
      ctaText: string;
      heroImageUrl?: string;
    };
    about: {
      title: string;
      body: string;
    };
    servicesTitle?: string;
    servicesSubtitle?: string;
    footerNote?: string;
    whatsappPrefillText?: string;
    footer?: {
      showLogo: boolean;
      tagline?: string;
      copyrightText?: string;
      links: Array<{ id: string; label: string; href: string }>;
      images: Array<{ url: string; caption?: string }>;
      socialLinks?: Array<{
        id: string;
        platform: "youtube" | "instagram" | "facebook" | "x" | "snapchat";
        url: string;
      }>;
    };
    layoutTree?: LayoutTree;
    customBlocks?: Array<{
      id: string;
      type: "heading" | "text" | "image" | "cta" | "spacer";
      heading?: string;
      body?: string;
      imageUrl?: string;
      ctaText?: string;
      ctaHref?: string;
      align?: "left" | "center";
    }>;
    gallery: Array<{ url: string; caption?: string }>;
    testimonials: Array<{ author: string; role?: string; quote: string; rating: number }>;
    faqs: Array<{ question: string; answer: string }>;
    showServices: boolean;
    showPricing: boolean;
    showGallery: boolean;
    showTestimonials: boolean;
    showFaqs: boolean;
    showMap: boolean;
    showContactForm: boolean;
    sectionOrder: string[];
  };
  seo: {
    title: string;
    description: string;
    keywords: string[];
  };
  status: "DRAFT" | "PUBLISHED";
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const WebsiteSchema = new Schema<IWebsite>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, unique: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 80 },
    templateId: { type: String, default: "salon-luxe" },
    theme: {
      primaryColor: { type: String, default: "#2563eb" },
      mode: { type: String, enum: ["light", "dark"], default: "dark" },
      fontStyle: { type: String, enum: ["modern", "editorial", "minimal"], default: "modern" },
    },
    branding: {
      businessName: { type: String, required: true, trim: true },
      tagline: { type: String, trim: true, maxlength: 180 },
      logoUrl: { type: String, trim: true },
      coverUrl: { type: String, trim: true },
      whatsappNumber: { type: String, trim: true },
      googleMapsUrl: { type: String, trim: true },
      email: { type: String, trim: true },
      phone: { type: String, trim: true },
      address: { type: String, trim: true },
    },
    sections: {
      navbar: {
        showLogo: { type: Boolean, default: true },
        showTagline: { type: Boolean, default: true },
        sticky: { type: Boolean, default: true },
        showThemeToggle: { type: Boolean, default: true },
        showWhatsappCta: { type: Boolean, default: true },
        showCta: { type: Boolean, default: true },
        ctaLabel: { type: String, default: "Book Now", maxlength: 40 },
        ctaHref: { type: String, default: "#contact", maxlength: 200 },
        buttons: {
          type: [
            {
              id: { type: String, required: true },
              label: { type: String, required: true, maxlength: 40 },
              href: { type: String, required: true, maxlength: 200 },
              variant: { type: String, enum: ["solid", "outline"], default: "solid" },
            },
          ],
          default: undefined,
        },
        links: {
          type: [
            {
              id: { type: String, required: true },
              label: { type: String, required: true, maxlength: 40 },
              href: { type: String, required: true, maxlength: 200 },
            },
          ],
          default: [
            { id: "nav-catalog", label: "Catalog", href: "#services" },
            { id: "nav-about", label: "About", href: "#about" },
            { id: "nav-reviews", label: "Reviews", href: "#reviews" },
            { id: "nav-faqs", label: "FAQs", href: "#faqs" },
            { id: "nav-contact", label: "Contact", href: "#contact" },
          ],
        },
      },
      hero: {
        headline: { type: String, required: true, maxlength: 180 },
        subheadline: { type: String, required: true, maxlength: 400 },
        ctaText: { type: String, default: "Book an Appointment", maxlength: 60 },
        heroImageUrl: { type: String },
      },
      about: {
        title: { type: String, default: "About Us", maxlength: 120 },
        body: { type: String, default: "Delivering trusted service experiences.", maxlength: 2000 },
      },
      servicesTitle: { type: String, maxlength: 120 },
      servicesSubtitle: { type: String, maxlength: 280 },
      footerNote: { type: String, maxlength: 240 },
      whatsappPrefillText: { type: String, maxlength: 300 },
      footer: {
        showLogo: { type: Boolean, default: true },
        tagline: { type: String, maxlength: 240 },
        copyrightText: { type: String, maxlength: 240 },
        links: {
          type: [
            {
              id: { type: String, required: true },
              label: { type: String, required: true, maxlength: 60 },
              href: { type: String, required: true, maxlength: 250 },
            },
          ],
          default: [],
        },
        images: {
          type: [
            {
              url: { type: String, required: true },
              caption: { type: String, maxlength: 140 },
            },
          ],
          default: [],
        },
        socialLinks: {
          type: [
            {
              id: { type: String, required: true },
              platform: {
                type: String,
                enum: ["youtube", "instagram", "facebook", "x", "snapchat"],
                required: true,
              },
              url: { type: String, required: true, maxlength: 500 },
            },
          ],
          default: [],
        },
      },
      layoutTree: { type: Schema.Types.Mixed },
      customBlocks: {
        type: [
          {
            id: { type: String, required: true },
            type: { type: String, enum: ["heading", "text", "image", "cta", "spacer"], required: true },
            heading: { type: String, maxlength: 200 },
            body: { type: String, maxlength: 3000 },
            imageUrl: { type: String, maxlength: 600 },
            ctaText: { type: String, maxlength: 80 },
            ctaHref: { type: String, maxlength: 250 },
            align: { type: String, enum: ["left", "center"], default: "left" },
          },
        ],
        default: [],
      },
      gallery: {
        type: [{ url: { type: String, required: true }, caption: { type: String } }],
        default: [],
      },
      testimonials: {
        type: [
          {
            author: { type: String, required: true },
            role: { type: String },
            quote: { type: String, required: true },
            rating: { type: Number, default: 5, min: 1, max: 5 },
          },
        ],
        default: [],
      },
      faqs: {
        type: [{ question: { type: String, required: true }, answer: { type: String, required: true } }],
        default: [],
      },
      showServices: { type: Boolean, default: true },
      showPricing: { type: Boolean, default: true },
      showGallery: { type: Boolean, default: true },
      showTestimonials: { type: Boolean, default: true },
      showFaqs: { type: Boolean, default: true },
      showMap: { type: Boolean, default: true },
      showContactForm: { type: Boolean, default: true },
      sectionOrder: {
        type: [String],
        default: ["hero", "about", "services", "gallery", "testimonials", "faqs", "contact"],
      },
    },
    seo: {
      title: { type: String, maxlength: 120 },
      description: { type: String, maxlength: 280 },
      keywords: { type: [String], default: [] },
    },
    status: { type: String, enum: ["DRAFT", "PUBLISHED"], default: "DRAFT" },
    publishedAt: { type: Date },
  },
  { timestamps: true }
);

WebsiteSchema.index({ slug: 1, status: 1 });

if (models.Website && !models.Website.schema.path("sections.footer.socialLinks")) {
  delete models.Website;
}

export const Website: Model<IWebsite> =
  models.Website || model<IWebsite>("Website", WebsiteSchema);

export interface IWebsitePage extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  websiteId: Types.ObjectId;
  slug: string;
  title: string;
  pageMode: "BLOCKS" | "CUSTOM_HTML";
  customHtml?: string;
  blocks: Array<{ type: string; heading?: string; body?: string; data?: Record<string, unknown> }>;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const WebsitePageSchema = new Schema<IWebsitePage>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    websiteId: { type: Schema.Types.ObjectId, ref: "Website", required: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    pageMode: { type: String, enum: ["BLOCKS", "CUSTOM_HTML"], default: "BLOCKS" },
    customHtml: { type: String, maxlength: 200000 },
    blocks: {
      type: [
        {
          type: { type: String, required: true },
          heading: { type: String },
          body: { type: String },
          data: { type: Schema.Types.Mixed },
        },
      ],
      default: [],
    },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

WebsitePageSchema.index({ websiteId: 1, slug: 1 }, { unique: true });

if (process.env.NODE_ENV !== "production" && models.WebsitePage) {
  delete models.WebsitePage;
}

export const WebsitePage: Model<IWebsitePage> =
  models.WebsitePage || model<IWebsitePage>("WebsitePage", WebsitePageSchema);

export const ASSET_CATEGORIES = [
  "logo",
  "banners",
  "services",
  "gallery",
  "staff",
  "products",
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export interface IMediaAsset extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  uploadedBy: Types.ObjectId;
  imageKitFileId: string;
  fileName: string;
  originalName: string;
  fileType: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  url: string;
  thumbnailUrl: string;
  folder: string;
  category: AssetCategory;
  createdAt: Date;
  updatedAt: Date;
}

const MediaAssetSchema = new Schema<IMediaAsset>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    imageKitFileId: { type: String, required: true },
    fileName: { type: String, required: true },
    originalName: { type: String, required: true },
    fileType: { type: String, default: "image" },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 1 },
    width: { type: Number },
    height: { type: Number },
    url: { type: String, required: true },
    thumbnailUrl: { type: String, required: true },
    folder: { type: String, required: true },
    category: { type: String, enum: ASSET_CATEGORIES, default: "gallery" },
  },
  { timestamps: true }
);

MediaAssetSchema.index({ businessId: 1, category: 1, createdAt: -1 });
MediaAssetSchema.index({ businessId: 1, imageKitFileId: 1 }, { unique: true });

export const MediaAsset: Model<IMediaAsset> =
  models.MediaAsset || model<IMediaAsset>("MediaAsset", MediaAssetSchema);

export interface INotification extends Document {
  _id: Types.ObjectId;
  businessId?: Types.ObjectId;
  userId?: Types.ObjectId;
  channel: "EMAIL" | "IN_APP";
  type: string;
  recipient: string;
  subject: string;
  status: "QUEUED" | "SENT" | "FAILED" | "SKIPPED";
  idempotencyKey?: string;
  readAt?: Date;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    channel: { type: String, enum: ["EMAIL", "IN_APP"], required: true },
    type: { type: String, required: true },
    recipient: { type: String, required: true },
    subject: { type: String, required: true },
    status: { type: String, enum: ["QUEUED", "SENT", "FAILED", "SKIPPED"], default: "QUEUED" },
    idempotencyKey: { type: String },
    readAt: { type: Date },
    error: { type: String },
  },
  { timestamps: true }
);

NotificationSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });
NotificationSchema.index({ businessId: 1, createdAt: -1 });

export const Notification: Model<INotification> =
  models.Notification || model<INotification>("Notification", NotificationSchema);

export interface IAuditLog extends Document {
  _id: Types.ObjectId;
  businessId?: Types.ObjectId;
  actorId?: Types.ObjectId;
  action: string;
  resourceType: string;
  resourceId?: string;
  status: "SUCCESS" | "FAILURE";
  ipAddress?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", index: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    action: { type: String, required: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String },
    status: { type: String, enum: ["SUCCESS", "FAILURE"], default: "SUCCESS" },
    ipAddress: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AuditLogSchema.index({ businessId: 1, createdAt: -1 });

export const AuditLog: Model<IAuditLog> =
  models.AuditLog || model<IAuditLog>("AuditLog", AuditLogSchema);

export interface IAiUsage extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  userId: Types.ObjectId;
  monthKey: string; // "2026-12"
  feature: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  createdAt: Date;
}

const AiUsageSchema = new Schema<IAiUsage>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    monthKey: { type: String, required: true },
    feature: { type: String, required: true },
    promptTokens: { type: Number, default: 0 },
    completionTokens: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AiUsageSchema.index({ businessId: 1, monthKey: 1 });

export const AiUsage: Model<IAiUsage> =
  models.AiUsage || model<IAiUsage>("AiUsage", AiUsageSchema);

export interface IContactSubmission extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  subject: string;
  message: string;
  ipAddress?: string;
  emailStatus: "SENT" | "SKIPPED" | "FAILED";
  isRead: boolean;
  createdAt: Date;
}

const ContactSubmissionSchema = new Schema<IContactSubmission>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 4000 },
    ipAddress: { type: String, maxlength: 64 },
    emailStatus: { type: String, enum: ["SENT", "SKIPPED", "FAILED"], default: "SKIPPED" },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

ContactSubmissionSchema.index({ createdAt: -1 });

export const ContactSubmission: Model<IContactSubmission> =
  models.ContactSubmission ||
  model<IContactSubmission>("ContactSubmission", ContactSubmissionSchema);
