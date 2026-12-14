import { z } from "zod";

export const PAGE_SCHEMA_VERSION = 2;

export const elementorWidgetTypeSchema = z.enum([
  "hero",
  "about",
  "services",
  "courses",
  "gallery",
  "testimonials",
  "faqs",
  "contact",
  "heading",
  "text",
  "image",
  "button",
  "cta",
  "divider",
  "spacer",
  "video",
  "pricing",
  "booking",
  "payment",
  "social",
  "navbar",
  "footer",
]);

export type ElementorWidgetTypeV2 = z.infer<typeof elementorWidgetTypeSchema>;

export const responsiveVisibilitySchema = z
  .object({
    desktop: z.boolean().optional(),
    tablet: z.boolean().optional(),
    mobile: z.boolean().optional(),
  })
  .optional();

export const responsiveStyleOverrideSchema = z.object({
  align: z.enum(["left", "center", "right"]).optional(),
  fontSize: z.enum(["sm", "md", "lg", "xl", "2xl"]).optional(),
  padding: z.enum(["none", "sm", "md", "lg"]).optional(),
  margin: z.enum(["none", "sm", "md", "lg"]).optional(),
  display: z.enum(["flex", "grid"]).optional(),
  flexDirection: z.enum(["row", "column"]).optional(),
  gridColumns: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
  gap: z.enum(["none", "sm", "md", "lg"]).optional(),
});

export const responsiveStylesSchema = z
  .object({
    desktop: responsiveStyleOverrideSchema.optional(),
    tablet: responsiveStyleOverrideSchema.optional(),
    mobile: responsiveStyleOverrideSchema.optional(),
  })
  .optional();

export const containerSettingsSchema = z.object({
  display: z.enum(["flex", "grid"]).default("flex"),
  flexDirection: z.enum(["row", "column"]).default("column"),
  gridColumns: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).default(1),
  gap: z.enum(["none", "sm", "md", "lg"]).default("md"),
  padding: z.enum(["none", "sm", "md", "lg"]).default("md"),
  margin: z.enum(["none", "sm", "md", "lg"]).optional(),
  justifyContent: z.enum(["start", "center", "between", "end"]).default("start"),
  alignItems: z.enum(["stretch", "start", "center", "end"]).default("stretch"),
  wrap: z.boolean().default(false),
  bgColor: z.string().max(40).optional(),
  textColor: z.string().max(40).optional(),
  borderRadius: z.enum(["none", "md", "xl", "2xl"]).optional(),
  border: z.boolean().optional(),
  visibility: responsiveVisibilitySchema,
  responsive: responsiveStylesSchema,
});

export const widgetSettingsSchema = z.object({
  heading: z.string().max(300).optional(),
  subheadline: z.string().max(500).optional(),
  body: z.string().max(20000).optional(),
  buttonText: z.string().max(80).optional(),
  buttonHref: z.string().max(500).optional(),
  buttonWidth: z.enum(["auto", "full"]).optional(),
  buttonSize: z.enum(["sm", "md", "lg", "xl"]).optional(),
  buttonVariant: z.enum(["solid", "outline", "ghost"]).optional(),
  buttons: z
    .array(
      z.object({
        id: z.string().max(64),
        text: z.string().max(80),
        href: z.string().max(500),
        variant: z.enum(["solid", "outline", "ghost"]).optional(),
        bgColor: z.string().max(40).optional(),
        textColor: z.string().max(40).optional(),
        fullWidth: z.boolean().optional(),
      })
    )
    .max(8)
    .optional(),
  imageUrl: z.string().max(1000).optional(),
  videoUrl: z.string().max(1000).optional(),
  align: z.enum(["left", "center", "right"]).optional(),
  fontSize: z.enum(["sm", "md", "lg", "xl", "2xl"]).optional(),
  fontWeight: z.enum(["normal", "medium", "semibold", "bold"]).optional(),
  textColor: z.string().max(40).optional(),
  bgColor: z.string().max(40).optional(),
  borderRadius: z.enum(["none", "md", "xl", "2xl"]).optional(),
  padding: z.enum(["none", "sm", "md", "lg"]).optional(),
  margin: z.enum(["none", "sm", "md", "lg"]).optional(),
  height: z.number().min(4).max(400).optional(),
  paymentAmount: z.number().min(0).max(10000000).optional(),
  paymentDescription: z.string().max(300).optional(),
  socialLinks: z
    .array(
      z.object({
        platform: z.string().max(40),
        url: z.string().max(500),
      })
    )
    .max(12)
    .optional(),
  pricingPlans: z
    .array(
      z.object({
        name: z.string().max(80),
        price: z.string().max(40),
        description: z.string().max(300).optional(),
        features: z.array(z.string().max(120)).max(10).optional(),
        ctaText: z.string().max(40).optional(),
        highlighted: z.boolean().optional(),
      })
    )
    .max(6)
    .optional(),
  visibility: responsiveVisibilitySchema,
  responsive: responsiveStylesSchema,
});

export const containerNodeSchema = z.object({
  id: z.string().min(1).max(120),
  kind: z.literal("container"),
  label: z.string().min(1).max(120),
  settings: containerSettingsSchema,
  children: z.array(z.string().min(1).max(120)).max(200),
});

export const widgetNodeSchema = z.object({
  id: z.string().min(1).max(120),
  kind: z.literal("widget"),
  widgetType: elementorWidgetTypeSchema,
  label: z.string().min(1).max(120),
  settings: widgetSettingsSchema,
});

export const elementorNodeSchema = z.discriminatedUnion("kind", [
  containerNodeSchema,
  widgetNodeSchema,
]);

export const layoutTreeSchema = z.object({
  schemaVersion: z.number().int().min(1).max(10).default(PAGE_SCHEMA_VERSION),
  rootId: z.string().min(1).max(120),
  nodes: z.record(z.string(), elementorNodeSchema),
});

export type ValidatedLayoutTree = z.infer<typeof layoutTreeSchema>;

/**
 * Migrates legacy v1 LayoutTree objects to v2 and validates against layoutTreeSchema.
 */
export function migrateAndValidateLayoutTree(raw: unknown): ValidatedLayoutTree {
  const obj = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const withVersion = {
    schemaVersion: typeof obj.schemaVersion === "number" ? obj.schemaVersion : PAGE_SCHEMA_VERSION,
    rootId: typeof obj.rootId === "string" ? obj.rootId : "root",
    nodes: typeof obj.nodes === "object" && obj.nodes !== null ? obj.nodes : {},
  };
  return layoutTreeSchema.parse(withVersion);
}
