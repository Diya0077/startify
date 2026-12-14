import { z } from "zod";
import { ASSET_CATEGORIES } from "@/server/models/growth.model";

export const updateWebsiteSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug can only contain lowercase letters, numbers, and hyphens")
    .min(3)
    .max(64)
    .optional(),
  templateId: z.string().trim().min(1).max(60).optional(),
  theme: z
    .object({
      primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      mode: z.enum(["light", "dark"]).optional(),
      fontStyle: z.enum(["modern", "editorial", "minimal"]).optional(),
    })
    .optional(),
  branding: z
    .object({
      businessName: z.string().trim().min(2).max(140).optional(),
      tagline: z.string().trim().max(180).optional(),
      logoUrl: z.string().trim().max(500).optional(),
      coverUrl: z.string().trim().max(500).optional(),
      whatsappNumber: z.string().trim().max(32).optional(),
      googleMapsUrl: z.string().trim().max(500).optional(),
      email: z.string().trim().max(254).optional(),
      phone: z.string().trim().max(32).optional(),
      address: z.string().trim().max(400).optional(),
    })
    .optional(),
  sections: z
    .object({
      navbar: z
        .object({
          showLogo: z.boolean().optional(),
          showTagline: z.boolean().optional(),
          sticky: z.boolean().optional(),
          showThemeToggle: z.boolean().optional(),
          showWhatsappCta: z.boolean().optional(),
          showCta: z.boolean().optional(),
          ctaLabel: z.string().trim().max(40).optional(),
          ctaHref: z.string().trim().max(200).optional(),
          buttons: z
            .array(
              z.object({
                id: z.string().min(1),
                label: z.string().trim().min(1).max(40),
                href: z.string().trim().min(1).max(200),
                variant: z.enum(["solid", "outline"]).optional(),
              })
            )
            .max(4)
            .optional(),
          links: z
            .array(
              z.object({
                id: z.string().min(1),
                label: z.string().trim().min(1).max(40),
                href: z.string().trim().min(1).max(200),
              })
            )
            .max(10)
            .optional(),
        })
        .optional(),
      hero: z
        .object({
          headline: z.string().trim().min(2).max(180),
          subheadline: z.string().trim().min(2).max(400),
          ctaText: z.string().trim().min(1).max(60),
          heroImageUrl: z.string().trim().max(500).optional(),
        })
        .optional(),
      about: z
        .object({
          title: z.string().trim().min(1).max(120),
          body: z.string().trim().min(1).max(2000),
        })
        .optional(),
      servicesTitle: z.string().trim().max(120).optional(),
      servicesSubtitle: z.string().trim().max(280).optional(),
      footerNote: z.string().trim().max(240).optional(),
      whatsappPrefillText: z.string().trim().max(300).optional(),
      footer: z
        .object({
          showLogo: z.boolean().optional(),
          tagline: z.string().trim().max(240).optional(),
          copyrightText: z.string().trim().max(240).optional(),
          links: z
            .array(
              z.object({
                id: z.string().min(1),
                label: z.string().trim().min(1).max(60),
                href: z.string().trim().min(1).max(250),
              })
            )
            .max(16)
            .optional(),
          images: z
            .array(
              z.object({
                url: z.string().trim().url(),
                caption: z.string().trim().max(140).optional(),
              })
            )
            .max(12)
            .optional(),
          socialLinks: z
            .array(
              z.object({
                id: z.string().min(1),
                platform: z.enum(["youtube", "instagram", "facebook", "x", "snapchat"]),
                url: z.string().trim().max(500),
              })
            )
            .max(10)
            .optional(),
        })
        .optional(),
      layoutTree: z.record(z.string(), z.unknown()).optional(),
      customBlocks: z
        .array(
          z.object({
            id: z.string().min(1),
            type: z.enum(["heading", "text", "image", "cta", "spacer"]),
            heading: z.string().trim().max(200).optional(),
            body: z.string().trim().max(3000).optional(),
            imageUrl: z.string().trim().max(600).optional(),
            ctaText: z.string().trim().max(80).optional(),
            ctaHref: z.string().trim().max(250).optional(),
            align: z.enum(["left", "center"]).optional(),
          })
        )
        .max(30)
        .optional(),
      gallery: z
        .array(z.object({ url: z.string().trim().url(), caption: z.string().trim().max(140).optional() }))
        .max(30)
        .optional(),
      testimonials: z
        .array(
          z.object({
            author: z.string().trim().min(1).max(100),
            role: z.string().trim().max(100).optional(),
            quote: z.string().trim().min(2).max(600),
            rating: z.number().int().min(1).max(5).default(5),
          })
        )
        .max(20)
        .optional(),
      faqs: z
        .array(
          z.object({
            question: z.string().trim().min(2).max(200),
            answer: z.string().trim().min(2).max(1000),
          })
        )
        .max(20)
        .optional(),
      showServices: z.boolean().optional(),
      showPricing: z.boolean().optional(),
      showGallery: z.boolean().optional(),
      showTestimonials: z.boolean().optional(),
      showFaqs: z.boolean().optional(),
      showMap: z.boolean().optional(),
      showContactForm: z.boolean().optional(),
      sectionOrder: z.array(z.string()).max(12).optional(),
    })
    .optional(),
  seo: z
    .object({
      title: z.string().trim().max(120).optional(),
      description: z.string().trim().max(280).optional(),
      keywords: z.array(z.string().trim().max(40)).max(20).optional(),
    })
    .optional(),
});

export const websitePageBlockSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["hero", "heading", "text", "image", "cta", "services", "gallery", "testimonials", "faqs", "contact", "spacer", "html"]),
  heading: z.string().trim().max(200).optional(),
  body: z.string().trim().max(20000).optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

export const createWebsitePageSchema = z.object({
  title: z.string().trim().min(1, "Page title is required").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Page slug must contain lowercase letters, numbers, or hyphens")
    .min(1)
    .max(60)
    .refine((s) => !["services", "programs"].includes(s), "Reserved route slug"),
  isPublished: z.boolean().default(true),
  pageMode: z.enum(["BLOCKS", "CUSTOM_HTML"]).default("BLOCKS"),
  customHtml: z.string().max(200000).optional(),
  blocks: z.array(websitePageBlockSchema).max(40).default([]),
});

export const updateWebsitePageSchema = createWebsitePageSchema.partial();

export const publicContactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(140),
  email: z.string().trim().email("Please enter a valid email").optional().or(z.literal("")),
  phone: z.string().trim().min(6, "Please enter a valid phone number").max(32).optional().or(z.literal("")),
  message: z.string().trim().min(4, "Please include a short message").max(2000),
  websiteHoneypot: z.string().max(0).optional(), // Anti-spam honeypot
});

export const registerMediaAssetSchema = z.object({
  imageKitFileId: z.string().min(1),
  fileName: z.string().min(1).max(255),
  originalName: z.string().min(1).max(255),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/avif"]),
  size: z.number().int().min(1).max(5 * 1024 * 1024),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  url: z.string().url(),
  thumbnailUrl: z.string().url(),
  folder: z.string().min(1),
  category: z.enum(ASSET_CATEGORIES).default("gallery"),
});

export const aiGenerateSchema = z.object({
  feature: z.enum([
    "website_copy",
    "business_description",
    "service_description",
    "social_caption",
    "whatsapp_draft",
    "review_reply",
    "translation",
    "marketing_suggestion",
  ]),
  prompt: z.string().trim().min(4, "Provide a short brief or context").max(1200),
  tone: z.enum(["professional", "warm", "luxury", "concise", "persuasive"]).default("professional"),
  targetLanguage: z.string().trim().max(40).optional(),
});
