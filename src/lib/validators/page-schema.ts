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
  "html",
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

const VALID_SPACING = new Set(["none", "sm", "md", "lg"]);
const VALID_FONT_SIZES = new Set(["sm", "md", "lg", "xl", "2xl"]);
const VALID_BORDER_RADIUS = new Set(["none", "md", "xl", "2xl"]);
const VALID_BUTTON_SIZES = new Set(["sm", "md", "lg", "xl"]);
const VALID_BUTTON_VARIANTS = new Set(["solid", "outline", "ghost"]);
const VALID_BUTTON_WIDTHS = new Set(["auto", "full"]);
const VALID_ALIGN = new Set(["left", "center", "right"]);
const VALID_FONT_WEIGHTS = new Set(["normal", "medium", "semibold", "bold"]);
const VALID_DISPLAY = new Set(["flex", "grid"]);
const VALID_FLEX_DIR = new Set(["row", "column"]);
const VALID_JUSTIFY = new Set(["start", "center", "between", "end"]);
const VALID_ALIGN_ITEMS = new Set(["stretch", "start", "center", "end"]);

const WIDGET_TYPE_ALIASES: Record<string, ElementorWidgetTypeV2> = {
  hero: "hero",
  banner: "hero",
  header: "hero",
  about: "about",
  story: "about",
  services: "services",
  service: "services",
  programs: "services",
  features: "services",
  courses: "courses",
  course: "courses",
  lms: "courses",
  gallery: "gallery",
  photos: "gallery",
  testimonials: "testimonials",
  testimonial: "testimonials",
  reviews: "testimonials",
  faqs: "faqs",
  faq: "faqs",
  contact: "contact",
  form: "contact",
  heading: "heading",
  title: "heading",
  text: "text",
  paragraph: "text",
  richtext: "text",
  rich_text: "text",
  image: "image",
  photo: "image",
  img: "image",
  button: "button",
  btn: "button",
  cta: "cta",
  divider: "divider",
  separator: "divider",
  hr: "divider",
  spacer: "spacer",
  space: "spacer",
  video: "video",
  pricing: "pricing",
  plans: "pricing",
  booking: "booking",
  appointment: "booking",
  payment: "payment",
  pay: "payment",
  social: "social",
  socials: "social",
  navbar: "navbar",
  nav: "navbar",
  footer: "footer",
  html: "html",
  custom_html: "html",
  customhtml: "html",
};

function stripNulls<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null && v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function coerceSpacing(val: unknown, fallback?: "none" | "sm" | "md" | "lg"): "none" | "sm" | "md" | "lg" | undefined {
  if (val === undefined || val === null) return fallback;
  if (typeof val === "number") {
    if (val <= 0) return "none";
    if (val <= 12) return "sm";
    if (val <= 28) return "md";
    return "lg";
  }
  const s = String(val).trim().toLowerCase();
  if (VALID_SPACING.has(s)) return s as "none" | "sm" | "md" | "lg";
  if (["0", "0px", "zero", "tightest"].includes(s)) return "none";
  if (["xs", "2xs", "small", "compact", "tight"].includes(s)) return "sm";
  if (["medium", "base", "normal", "default", "regular"].includes(s)) return "md";
  if (["large", "xl", "2xl", "3xl", "4xl", "wide", "spacious", "huge"].includes(s)) return "lg";
  const pxMatch = s.match(/^(\d+(?:\.\d+)?)\s*(px|rem|em)?$/);
  if (pxMatch) {
    const num = Number(pxMatch[1]);
    const unit = pxMatch[2] || "px";
    const px = unit === "rem" || unit === "em" ? num * 16 : num;
    if (px <= 2) return "none";
    if (px <= 14) return "sm";
    if (px <= 28) return "md";
    return "lg";
  }
  return fallback;
}

function coerceFontSize(val: unknown): "sm" | "md" | "lg" | "xl" | "2xl" | undefined {
  if (val === undefined || val === null) return undefined;
  const s = String(val).trim().toLowerCase();
  if (VALID_FONT_SIZES.has(s)) return s as "sm" | "md" | "lg" | "xl" | "2xl";
  if (["xs", "small"].includes(s)) return "sm";
  if (["base", "medium", "normal", "default"].includes(s)) return "md";
  if (["large"].includes(s)) return "lg";
  if (["3xl", "4xl", "5xl", "display"].includes(s)) return "2xl";
  return undefined;
}

function coerceBorderRadius(val: unknown): "none" | "md" | "xl" | "2xl" | undefined {
  if (val === undefined || val === null) return undefined;
  const s = String(val).trim().toLowerCase();
  if (VALID_BORDER_RADIUS.has(s)) return s as "none" | "md" | "xl" | "2xl";
  if (["0", "0px", "square", "sharp"].includes(s)) return "none";
  if (["sm", "small", "rounded"].includes(s)) return "md";
  if (["lg", "large"].includes(s)) return "xl";
  if (["3xl", "full", "pill"].includes(s)) return "2xl";
  return undefined;
}

function coerceAlign(val: unknown): "left" | "center" | "right" | undefined {
  if (val === undefined || val === null) return undefined;
  const s = String(val).trim().toLowerCase();
  if (VALID_ALIGN.has(s)) return s as "left" | "center" | "right";
  if (["middle", "centered"].includes(s)) return "center";
  if (["end"].includes(s)) return "right";
  if (["start", "justify"].includes(s)) return "left";
  return undefined;
}

function coerceGridColumns(val: unknown): 1 | 2 | 3 | 4 | undefined {
  if (val === undefined || val === null) return undefined;
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return undefined;
  if (n <= 1) return 1;
  if (n === 2) return 2;
  if (n === 3) return 3;
  return 4;
}

function normalizeResponsiveOverrides(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const input = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const bp of ["desktop", "tablet", "mobile"]) {
    const bpVal = input[bp];
    if (!bpVal || typeof bpVal !== "object") continue;
    const cleaned = stripNulls(bpVal as Record<string, unknown>);
    const normalized: Record<string, unknown> = {};
    const align = coerceAlign(cleaned.align);
    if (align) normalized.align = align;
    const fontSize = coerceFontSize(cleaned.fontSize);
    if (fontSize) normalized.fontSize = fontSize;
    const padding = coerceSpacing(cleaned.padding);
    if (padding) normalized.padding = padding;
    const margin = coerceSpacing(cleaned.margin);
    if (margin) normalized.margin = margin;
    if (typeof cleaned.display === "string" && VALID_DISPLAY.has(cleaned.display.toLowerCase())) {
      normalized.display = cleaned.display.toLowerCase();
    }
    if (typeof cleaned.flexDirection === "string" && VALID_FLEX_DIR.has(cleaned.flexDirection.toLowerCase())) {
      normalized.flexDirection = cleaned.flexDirection.toLowerCase();
    }
    const cols = coerceGridColumns(cleaned.gridColumns);
    if (cols) normalized.gridColumns = cols;
    const gap = coerceSpacing(cleaned.gap);
    if (gap) normalized.gap = gap;
    out[bp] = normalized;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeContainerSettings(raw: unknown): Record<string, unknown> {
  const input = raw && typeof raw === "object" ? stripNulls(raw as Record<string, unknown>) : {};
  const rawDisplay = typeof input.display === "string" ? input.display.toLowerCase() : "flex";
  const display = VALID_DISPLAY.has(rawDisplay) ? rawDisplay : "flex";

  const rawDir = typeof input.flexDirection === "string" ? input.flexDirection.toLowerCase() : "column";
  const flexDirection = VALID_FLEX_DIR.has(rawDir)
    ? rawDir
    : rawDir === "horizontal"
      ? "row"
      : "column";

  const rawJustify = typeof input.justifyContent === "string" ? input.justifyContent.toLowerCase() : "start";
  const justifyContent = VALID_JUSTIFY.has(rawJustify)
    ? rawJustify
    : rawJustify.includes("between")
      ? "between"
      : rawJustify.includes("center")
        ? "center"
        : rawJustify.includes("end")
          ? "end"
          : "start";

  const rawAlignItems = typeof input.alignItems === "string" ? input.alignItems.toLowerCase() : "stretch";
  const alignItems = VALID_ALIGN_ITEMS.has(rawAlignItems)
    ? rawAlignItems
    : rawAlignItems.includes("start")
      ? "start"
      : rawAlignItems.includes("center")
        ? "center"
        : rawAlignItems.includes("end")
          ? "end"
          : "stretch";

  return {
    display,
    flexDirection,
    gridColumns: coerceGridColumns(input.gridColumns) ?? 1,
    gap: coerceSpacing(input.gap, "md"),
    padding: coerceSpacing(input.padding, "md"),
    ...(coerceSpacing(input.margin) ? { margin: coerceSpacing(input.margin) } : {}),
    justifyContent,
    alignItems,
    wrap: typeof input.wrap === "boolean" ? input.wrap : false,
    ...(typeof input.bgColor === "string" ? { bgColor: input.bgColor.slice(0, 40) } : {}),
    ...(typeof input.textColor === "string" ? { textColor: input.textColor.slice(0, 40) } : {}),
    ...(coerceBorderRadius(input.borderRadius) ? { borderRadius: coerceBorderRadius(input.borderRadius) } : {}),
    ...(typeof input.border === "boolean" ? { border: input.border } : {}),
    ...(input.visibility && typeof input.visibility === "object" ? { visibility: input.visibility } : {}),
    ...(normalizeResponsiveOverrides(input.responsive)
      ? { responsive: normalizeResponsiveOverrides(input.responsive) }
      : {}),
  };
}

function normalizeWidgetSettings(
  raw: unknown,
  fallbackLabel?: string,
  widgetType?: ElementorWidgetTypeV2
): Record<string, unknown> {
  const input = raw && typeof raw === "object" ? stripNulls(raw as Record<string, unknown>) : {};
  const out: Record<string, unknown> = { ...input };

  const pickString = (...candidates: unknown[]): string | undefined => {
    for (const c of candidates) {
      if (typeof c === "string" && c.trim().length > 0) {
        return c.trim();
      }
    }
    return undefined;
  };

  const resolvedHeading = pickString(out.heading, out.title, out.headline, out.name);
  if (resolvedHeading) out.heading = resolvedHeading.slice(0, 300);
  else delete out.heading;

  const resolvedSubheadline = pickString(out.subheadline, out.subtitle, out.tagline, out.caption);
  if (resolvedSubheadline) out.subheadline = resolvedSubheadline.slice(0, 500);
  else delete out.subheadline;

  let resolvedBody = pickString(out.body, out.description, out.content, out.text, out.copy, out.summary);
  if (!resolvedBody && Array.isArray(out.items)) {
    const lines = out.items
      .map((item) => {
        if (typeof item === "string") return `• ${item}`;
        if (item && typeof item === "object") {
          const rec = item as Record<string, unknown>;
          const t = pickString(rec.title, rec.heading, rec.name);
          const d = pickString(rec.description, rec.body, rec.text, rec.subtitle);
          return t && d ? `• ${t}: ${d}` : t ? `• ${t}` : d ? `• ${d}` : "";
        }
        return "";
      })
      .filter(Boolean);
    if (lines.length > 0) resolvedBody = lines.join("\n");
  }
  if (!resolvedBody && widgetType === "text" && fallbackLabel && fallbackLabel.length > 3) {
    resolvedBody = fallbackLabel;
  }
  if (resolvedBody) out.body = resolvedBody.slice(0, 20000);
  else delete out.body;

  const resolvedBtnText = pickString(out.buttonText, out.ctaText, out.ctaLabel, out.btnText, widgetType === "button" ? out.label : undefined);
  if (resolvedBtnText) out.buttonText = resolvedBtnText.slice(0, 80);
  else delete out.buttonText;

  const resolvedBtnHref = pickString(out.buttonHref, out.ctaHref, out.href, out.url, out.link);
  if (resolvedBtnHref) out.buttonHref = resolvedBtnHref.slice(0, 500);
  else delete out.buttonHref;

  const resolvedImageUrl = pickString(out.imageUrl, out.image, out.src, out.imgUrl);
  if (resolvedImageUrl) out.imageUrl = resolvedImageUrl.slice(0, 1000);
  else delete out.imageUrl;

  const resolvedVideoUrl = pickString(out.videoUrl, out.video, out.embedUrl);
  if (resolvedVideoUrl) out.videoUrl = resolvedVideoUrl.slice(0, 1000);
  else delete out.videoUrl;

  if (!Array.isArray(out.pricingPlans)) {
    if (Array.isArray(out.plans)) out.pricingPlans = out.plans;
    else if (Array.isArray(out.tiers)) out.pricingPlans = out.tiers;
  }

  if (typeof out.buttonWidth === "string" && VALID_BUTTON_WIDTHS.has(out.buttonWidth.toLowerCase())) {
    out.buttonWidth = out.buttonWidth.toLowerCase();
  } else {
    delete out.buttonWidth;
  }

  if (typeof out.buttonSize === "string") {
    const bs = out.buttonSize.toLowerCase();
    if (VALID_BUTTON_SIZES.has(bs)) out.buttonSize = bs;
    else if (bs === "xs") out.buttonSize = "sm";
    else if (bs === "base" || bs === "default") out.buttonSize = "md";
    else if (bs === "2xl") out.buttonSize = "xl";
    else delete out.buttonSize;
  } else {
    delete out.buttonSize;
  }

  if (typeof out.buttonVariant === "string") {
    const bv = out.buttonVariant.toLowerCase();
    if (VALID_BUTTON_VARIANTS.has(bv)) out.buttonVariant = bv;
    else if (bv === "bordered") out.buttonVariant = "outline";
    else if (bv === "link" || bv === "text") out.buttonVariant = "ghost";
    else out.buttonVariant = "solid";
  } else {
    delete out.buttonVariant;
  }

  const align = coerceAlign(out.align);
  if (align) out.align = align;
  else delete out.align;

  const fontSize = coerceFontSize(out.fontSize);
  if (fontSize) out.fontSize = fontSize;
  else delete out.fontSize;

  if (typeof out.fontWeight === "string" && VALID_FONT_WEIGHTS.has(out.fontWeight.toLowerCase())) {
    out.fontWeight = out.fontWeight.toLowerCase();
  } else {
    delete out.fontWeight;
  }

  const borderRadius = coerceBorderRadius(out.borderRadius);
  if (borderRadius) out.borderRadius = borderRadius;
  else delete out.borderRadius;

  const padding = coerceSpacing(out.padding);
  if (padding) out.padding = padding;
  else delete out.padding;

  const margin = coerceSpacing(out.margin);
  if (margin) out.margin = margin;
  else delete out.margin;

  if (out.height !== undefined) {
    const h = Number(out.height);
    if (Number.isFinite(h)) out.height = Math.min(400, Math.max(4, Math.round(h)));
    else delete out.height;
  }

  if (out.paymentAmount !== undefined) {
    const amt = Number(out.paymentAmount);
    if (Number.isFinite(amt) && amt >= 0) out.paymentAmount = Math.min(10000000, amt);
    else delete out.paymentAmount;
  }

  const resp = normalizeResponsiveOverrides(out.responsive);
  if (resp) out.responsive = resp;
  else delete out.responsive;

  if (Array.isArray(out.buttons)) {
    out.buttons = out.buttons.slice(0, 8).map((b, idx) => {
      const btn = b && typeof b === "object" ? (b as Record<string, unknown>) : {};
      const bv = typeof btn.variant === "string" ? btn.variant.toLowerCase() : "solid";
      return {
        id: typeof btn.id === "string" && btn.id.trim() ? btn.id.slice(0, 64) : `btn-${idx + 1}`,
        text: typeof btn.text === "string" && btn.text.trim() ? btn.text.slice(0, 80) : "Learn More",
        href: typeof btn.href === "string" && btn.href.trim() ? btn.href.slice(0, 500) : "#contact",
        variant: VALID_BUTTON_VARIANTS.has(bv) ? bv : "solid",
        ...(typeof btn.bgColor === "string" ? { bgColor: btn.bgColor.slice(0, 40) } : {}),
        ...(typeof btn.textColor === "string" ? { textColor: btn.textColor.slice(0, 40) } : {}),
        ...(typeof btn.fullWidth === "boolean" ? { fullWidth: btn.fullWidth } : {}),
      };
    });
  } else {
    delete out.buttons;
  }

  if (Array.isArray(out.pricingPlans)) {
    out.pricingPlans = out.pricingPlans.slice(0, 6).map((p) => {
      const plan = p && typeof p === "object" ? (p as Record<string, unknown>) : {};
      return {
        name: typeof plan.name === "string" && plan.name.trim() ? plan.name.slice(0, 80) : "Standard Plan",
        price: typeof plan.price === "string" && plan.price.trim() ? plan.price.slice(0, 40) : "₹999",
        ...(typeof plan.description === "string" ? { description: plan.description.slice(0, 300) } : {}),
        ...(Array.isArray(plan.features)
          ? { features: plan.features.slice(0, 10).map((f) => String(f).slice(0, 120)) }
          : {}),
        ...(typeof plan.ctaText === "string" ? { ctaText: plan.ctaText.slice(0, 40) } : {}),
        ...(typeof plan.highlighted === "boolean" ? { highlighted: plan.highlighted } : {}),
      };
    });
  } else {
    delete out.pricingPlans;
  }

  return out;
}

/**
 * Migrates legacy v1 LayoutTree objects to v2, normalizes LLM enum variations,
 * and validates against layoutTreeSchema.
 */
export function migrateAndValidateLayoutTree(raw: unknown): ValidatedLayoutTree {
  const obj = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const rootId = typeof obj.rootId === "string" && obj.rootId.trim() ? obj.rootId.trim() : "root";
  const rawNodes =
    typeof obj.nodes === "object" && obj.nodes !== null ? (obj.nodes as Record<string, unknown>) : {};

  const normalizedNodes: Record<string, Record<string, unknown>> = {};

  for (const [nodeKey, rawVal] of Object.entries(rawNodes)) {
    if (!rawVal || typeof rawVal !== "object") continue;
    const node = rawVal as Record<string, unknown>;
    const id = typeof node.id === "string" && node.id.trim() ? node.id.trim().slice(0, 120) : nodeKey.slice(0, 120);
    const label =
      typeof node.label === "string" && node.label.trim() ? node.label.trim().slice(0, 120) : id;

    const looksContainer =
      node.kind === "container" ||
      Array.isArray(node.children) ||
      id === rootId;

    if (looksContainer) {
      normalizedNodes[id] = {
        id,
        kind: "container",
        label,
        settings: normalizeContainerSettings(node.settings),
        children: Array.isArray(node.children)
          ? node.children.filter((c): c is string => typeof c === "string" && c.trim().length > 0).slice(0, 200)
          : [],
      };
    } else {
      const rawType = typeof node.widgetType === "string" ? node.widgetType.trim().toLowerCase() : "text";
      const widgetType = WIDGET_TYPE_ALIASES[rawType] ?? "text";
      normalizedNodes[id] = {
        id,
        kind: "widget",
        widgetType,
        label,
        settings: normalizeWidgetSettings(node.settings, label, widgetType),
      };
    }
  }

  if (!normalizedNodes[rootId] || normalizedNodes[rootId].kind !== "container") {
    const childKeys = Object.keys(normalizedNodes).filter((k) => k !== rootId);
    normalizedNodes[rootId] = {
      id: rootId,
      kind: "container",
      label: "Page Root",
      settings: normalizeContainerSettings({ padding: "none", gap: "lg" }),
      children: childKeys,
    };
  }

  for (const node of Object.values(normalizedNodes)) {
    if (node.kind === "container" && Array.isArray(node.children)) {
      node.children = (node.children as string[]).filter((cid) => Boolean(normalizedNodes[cid]));
    }
  }

  const withVersion = {
    schemaVersion: typeof obj.schemaVersion === "number" ? obj.schemaVersion : PAGE_SCHEMA_VERSION,
    rootId,
    nodes: normalizedNodes,
  };
  return layoutTreeSchema.parse(withVersion);
}
