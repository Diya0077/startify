"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Clock,
  Columns2,
  Copy,
  ExternalLink,
  GraduationCap,
  GripVertical,
  Layers,
  Link2,
  Mail,
  MapPin,
  Menu,
  Moon,
  Pencil,
  Phone,
  Plus,
  Repeat,
  Sparkles,
  Star,
  Sun,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";

/** Uses Next.js <Link> for internal SPA navigation and <a> only for external/protocol URIs. */
function SmartLink({
  href,
  children,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const isExternalOrProtocol = /^(https?:\/\/|mailto:|tel:|upi:)/i.test(href);
  if (isExternalOrProtocol) {
    return (
      <a href={href} {...props}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} {...props}>
      {children}
    </Link>
  );
}

/** Crisp WhatsApp emblem icon for public storefront & service quick-chat links. */
export function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.8 14.01c-.24.69-1.42 1.31-1.95 1.39-.51.08-1.15.11-1.86-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.18-.32.4-.45.54-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.14 1.02 2.1 1.33 2.4 1.48.3.15.47.12.65-.08.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.01.96.3.15.49.22.56.34.07.12.07.72-.17 1.41Z" />
    </svg>
  );
}
import { getIndustryConfig, getServiceDisplayImage } from "@/lib/constants/industries";
import {
  buildDefaultLayoutTree,
  resolveStorefrontHref,
  type ContainerNode,
  type ElementorNode,
  type LayoutTree,
  type WidgetNode,
  type WidgetSettings,
} from "@/lib/constants/elementor-tree";
import { formatMoney } from "@/lib/money";
import { sanitizeCustomPageHtml } from "@/lib/website-html";
import { PublicContactForm } from "@/components/site/public-contact-form";
import { PublicPaymentWidget } from "@/components/site/public-payment-widget";
import { PublicReviewsSection } from "@/components/site/public-reviews-section";
import { SocialBrandIcon, type SocialPlatformId } from "@/components/site/social-brand-icons";
import { InlineEditableText } from "@/components/website-builder/inline-editable-text";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export type ElementorBlockId = string;

export interface CustomWebsiteBlock {
  id: string;
  type: "heading" | "text" | "image" | "cta" | "spacer";
  heading?: string;
  body?: string;
  imageUrl?: string;
  ctaText?: string;
  ctaHref?: string;
  align?: "left" | "center";
}

export interface NavbarLinkItem {
  id: string;
  label: string;
  href: string;
}

export interface NavbarButtonItem {
  id: string;
  label: string;
  href: string;
  variant?: "solid" | "outline";
}

export interface NavbarConfig {
  showLogo: boolean;
  showTagline: boolean;
  sticky: boolean;
  showThemeToggle: boolean;
  showWhatsappCta: boolean;
  showCta?: boolean;
  ctaLabel: string;
  ctaHref?: string;
  buttons?: NavbarButtonItem[];
  links: NavbarLinkItem[];
}

export interface StorefrontCourseItem {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  description: string;
  thumbnailUrl?: string;
  instructorName: string;
  priceMinor: number;
  discountedPriceMinor?: number;
  currency: string;
  durationText?: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  category?: string;
  totalLessons: number;
}

export interface StorefrontServiceItem {
  id: string;
  name: string;
  description?: string;
  priceMinor: number;
  pricingType?: "ONE_TIME" | "SUBSCRIPTION" | "FREE";
  billingInterval?: "MONTHLY" | "QUARTERLY" | "YEARLY";
  durationMinutes: number;
  category: string;
  image?: string;
  level?: string;
  instructorName?: string;
  highlights?: string[];
  curriculum?: Array<{ title: string; duration?: string; description?: string }>;
  pricingTiers?: Array<{
    name: string;
    priceMinor: number;
    billingType: "ONE_TIME" | "SUBSCRIPTION";
    interval?: "MONTHLY" | "QUARTERLY" | "YEARLY";
    badge?: string;
    features: string[];
  }>;
}

export interface StorefrontData {
  slug: string;
  templateId: string;
  industry: string;
  currency: string;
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
    navbar?: NavbarConfig;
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
      links: NavbarLinkItem[];
      images: Array<{ url: string; caption?: string }>;
      socialLinks?: Array<{
        id: string;
        platform: SocialPlatformId;
        url: string;
      }>;
    };
    layoutTree?: LayoutTree;
    customBlocks?: CustomWebsiteBlock[];
    gallery: Array<{ url: string; caption?: string }>;
    testimonials: Array<{ author: string; role?: string; quote: string; rating: number }>;
    faqs: Array<{ question: string; answer: string }>;
    showServices: boolean;
    showPricing: boolean;
    showGallery?: boolean;
    showTestimonials?: boolean;
    showFaqs?: boolean;
    showMap?: boolean;
    showContactForm: boolean;
    sectionOrder?: string[];
  };
  services: StorefrontServiceItem[];
  courses?: StorefrontCourseItem[];
}

const DEFAULT_NAV_LINKS: NavbarLinkItem[] = [
  { id: "nav-catalog", label: "Catalog", href: "#services" },
  { id: "nav-about", label: "About", href: "#about" },
  { id: "nav-reviews", label: "Reviews", href: "#reviews" },
  { id: "nav-faqs", label: "FAQs", href: "#faqs" },
  { id: "nav-contact", label: "Contact", href: "#contact" },
];

const INTERVAL_SHORT: Record<string, string> = {
  MONTHLY: "/mo",
  QUARTERLY: "/qtr",
  YEARLY: "/yr",
};

function buildEmbedMapUrl(googleMapsUrl?: string, address?: string, businessName?: string): string | null {
  const rawQuery = address?.trim() || businessName?.trim();
  if (googleMapsUrl && googleMapsUrl.includes("google.com/maps/embed")) {
    return googleMapsUrl;
  }
  if (googleMapsUrl && googleMapsUrl.includes("?q=")) {
    try {
      const url = new URL(googleMapsUrl);
      const q = url.searchParams.get("q");
      if (q) {
        return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
      }
    } catch {
      // fall through
    }
  }
  if (rawQuery) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(rawQuery)}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
  }
  return null;
}

const GAP_CLASSES: Record<string, string> = {
  none: "gap-0",
  sm: "gap-2.5",
  md: "gap-5",
  lg: "gap-8",
};

const PAD_CLASSES: Record<string, string> = {
  none: "p-0",
  sm: "p-3",
  md: "p-5 @xl:p-7",
  lg: "p-7 @xl:p-10",
};

const RADIUS_CLASSES: Record<string, string> = {
  none: "rounded-none",
  md: "rounded-xl",
  xl: "rounded-2xl",
  "2xl": "rounded-3xl",
};

/**
 * Exact dropzone slot between or inside any Flexbox / Grid container.
 */
function CanvasSlotDropzone({
  containerId,
  index,
  horizontal = false,
  empty = false,
}: {
  containerId: string;
  index: number;
  horizontal?: boolean;
  empty?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `drop:${containerId}:${index}`,
    data: { kind: "slot", containerId, index },
  });

  if (empty) {
    return (
      <div
        ref={setNodeRef}
        className={`flex min-h-[84px] w-full items-center justify-center rounded-xl border-2 border-dashed text-xs font-medium transition-all ${
          isOver
            ? "border-blue-500 bg-blue-500/15 text-blue-500 scale-[1.01]"
            : "border-border/70 bg-muted/20 text-muted-foreground"
        }`}
      >
        {isOver ? "Release to place element here" : "Drag any Elementor widget or container here"}
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      className={`transition-all ${
        horizontal
          ? `min-w-[10px] self-stretch rounded-full ${isOver ? "w-5 bg-blue-500/60 ring-2 ring-blue-500" : "w-1.5 bg-transparent hover:bg-sky-400/30"}`
          : `w-full rounded-full ${isOver ? "h-6 bg-blue-500/25 border-2 border-dashed border-blue-500 flex items-center justify-center" : "h-2 bg-transparent hover:bg-sky-400/25"}`
      }`}
    >
      {isOver && !horizontal && (
        <span className="text-[10px] font-bold text-blue-600">Drop here</span>
      )}
    </div>
  );
}

function InteractiveLayerChrome({
  nodeId,
  label,
  isContainer,
  selectedBlock,
  onSelectBlock,
  onMoveBlock,
  onDuplicateBlock,
  onDeleteBlock,
  canMoveUp,
  canMoveDown,
  children,
}: {
  nodeId: string;
  label: string;
  isContainer?: boolean;
  selectedBlock?: string | null;
  onSelectBlock?: (id: string) => void;
  onMoveBlock?: (id: string, dir: "up" | "down") => void;
  onDuplicateBlock?: (id: string) => void;
  onDeleteBlock?: (id: string) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({
    id: `node:${nodeId}`,
    data: { kind: "node", nodeId },
  });

  const { setNodeRef: setDropRef, isOver: isWidgetOver } = useDroppable({
    id: `widget-drop:${nodeId}`,
    data: { kind: "widget", nodeId },
    disabled: Boolean(isContainer),
  });

  const isSelected = selectedBlock === nodeId;

  return (
    <div
      ref={(el) => {
        setDragRef(el);
        setDropRef(el);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelectBlock?.(nodeId);
      }}
      className={`group/el relative cursor-pointer transition-all rounded-2xl ${
        isDragging ? "opacity-40" : ""
      } ${
        isWidgetOver && !isContainer ? "ring-2 ring-emerald-500 bg-emerald-500/5" : ""
      } ${
        isSelected
          ? isContainer
            ? "ring-2 ring-indigo-500 ring-offset-2 ring-offset-background"
            : "ring-2 ring-blue-500 ring-offset-2 ring-offset-background"
          : isContainer
            ? "hover:ring-1 hover:ring-indigo-400/75"
            : "hover:ring-1 hover:ring-sky-400/75"
      }`}
    >
      {/* Floating Elementor Handle Toolbar */}
      <div
        className={`absolute left-3 -top-3 z-30 flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-md transition-opacity ${
          isSelected
            ? isContainer
              ? "bg-indigo-600 text-white opacity-100"
              : "bg-blue-600 text-white opacity-100"
            : "bg-slate-900/90 text-white opacity-0 group-hover/el:opacity-100"
        }`}
      >
        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          title="Drag to move anywhere in any container"
          className="cursor-grab touch-none rounded-full p-0.5 hover:bg-white/20 active:cursor-grabbing"
        >
          <GripVertical className="h-3 w-3" />
        </button>
        <span className="inline-flex items-center gap-1 px-1">
          {isContainer ? <Columns2 className="h-2.5 w-2.5" /> : <Pencil className="h-2.5 w-2.5" />}
          {label}
        </span>

        {onMoveBlock && canMoveUp && (
          <button
            type="button"
            title="Move up / left"
            onClick={(e) => {
              e.stopPropagation();
              onMoveBlock(nodeId, "up");
            }}
            className="rounded-full p-0.5 hover:bg-white/20"
          >
            <ArrowUp className="h-3 w-3" />
          </button>
        )}
        {onMoveBlock && canMoveDown && (
          <button
            type="button"
            title="Move down / right"
            onClick={(e) => {
              e.stopPropagation();
              onMoveBlock(nodeId, "down");
            }}
            className="rounded-full p-0.5 hover:bg-white/20"
          >
            <ArrowDown className="h-3 w-3" />
          </button>
        )}
        {onDuplicateBlock && nodeId !== "root" && (
          <button
            type="button"
            title="Duplicate layer"
            onClick={(e) => {
              e.stopPropagation();
              onDuplicateBlock(nodeId);
            }}
            className="rounded-full p-0.5 hover:bg-white/20"
          >
            <Copy className="h-3 w-3" />
          </button>
        )}
        {onDeleteBlock && nodeId !== "root" && (
          <button
            type="button"
            title="Delete layer"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteBlock(nodeId);
            }}
            className="rounded-full p-0.5 hover:bg-rose-500/85"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>

      {children}
    </div>
  );
}

export function StorefrontRenderer({
  site,
  isPreviewMode = false,
  selectedBlock = null,
  onSelectBlock,
  onMoveBlock,
  onDuplicateBlock,
  onDeleteBlock,
  onPreviewModeChange,
  onInlineUpdateWidget,
  onUpdateNavbar,
  treeOverride,
  customHtmlOverride,
}: {
  site: StorefrontData;
  isPreviewMode?: boolean;
  selectedBlock?: ElementorBlockId | null;
  onSelectBlock?: (id: ElementorBlockId) => void;
  onMoveBlock?: (id: string, dir: "up" | "down") => void;
  onDuplicateBlock?: (id: string) => void;
  onDeleteBlock?: (id: string) => void;
  onPreviewModeChange?: (nextMode: "light" | "dark") => void;
  onInlineUpdateWidget?: (nodeId: string, patch: Partial<WidgetSettings>) => void;
  onUpdateNavbar?: (patch: Partial<NavbarConfig>) => void;
  treeOverride?: LayoutTree;
  customHtmlOverride?: string;
}) {
  const [visitorModeOverride, setVisitorModeOverride] = useState<"light" | "dark" | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingHeroBtnLinkIdx, setEditingHeroBtnLinkIdx] = useState<number | null>(null);

  const effectiveMode = isPreviewMode
    ? site.theme.mode
    : (visitorModeOverride ?? site.theme.mode);

  const handleToggleTheme = () => {
    const next: "light" | "dark" = effectiveMode === "dark" ? "light" : "dark";
    if (isPreviewMode && onPreviewModeChange) {
      onPreviewModeChange(next);
    } else {
      setVisitorModeOverride(next);
    }
  };

  const industryCfg = getIndustryConfig(site.industry);
  const accent = site.theme.primaryColor || "#2563eb";
  const heroImg = site.sections.hero.heroImageUrl || industryCfg.imageUrl;
  const whatsappCustomText =
    site.sections.whatsappPrefillText?.trim() ||
    `Hi ${site.branding.businessName}, I would like to inquire about your services.`;
  const whatsappDisplayNumber =
    site.branding.whatsappNumber?.trim() || site.branding.phone?.trim() || "";
  const whatsappNumeric = whatsappDisplayNumber.replace(/[^0-9]/g, "");
  const whatsappHref = whatsappNumeric
    ? `https://wa.me/${whatsappNumeric}?text=${encodeURIComponent(whatsappCustomText)}`
    : null;
  const phoneDigits = site.branding.phone?.replace(/[^0-9+]/g, "") || "";
  const phoneTelHref = phoneDigits ? `tel:${phoneDigits}` : null;
  const mapEmbedUrl = buildEmbedMapUrl(
    site.branding.googleMapsUrl,
    site.branding.address,
    site.branding.businessName
  );

  const navbar: NavbarConfig = {
    showLogo: site.sections.navbar?.showLogo ?? true,
    showTagline: site.sections.navbar?.showTagline ?? true,
    sticky: site.sections.navbar?.sticky ?? true,
    showThemeToggle: site.sections.navbar?.showThemeToggle ?? true,
    showWhatsappCta: site.sections.navbar?.showWhatsappCta ?? true,
    ctaLabel: site.sections.navbar?.ctaLabel || site.sections.hero.ctaText || "Book Now",
    links:
      site.sections.navbar?.links && site.sections.navbar.links.length > 0
        ? site.sections.navbar.links
        : DEFAULT_NAV_LINKS,
  };

  const fontClass =
    site.theme.fontStyle === "editorial"
      ? "font-serif"
      : site.theme.fontStyle === "minimal"
        ? "tracking-tight"
        : "font-sans";

  const tree: LayoutTree =
    treeOverride && treeOverride.rootId && treeOverride.nodes
      ? treeOverride
      : site.sections.layoutTree && site.sections.layoutTree.rootId && site.sections.layoutTree.nodes
        ? site.sections.layoutTree
        : buildDefaultLayoutTree(site.sections);

  const isDark = effectiveMode === "dark";

  function renderWidgetBody(node: WidgetNode): ReactNode {
    const s = node.settings ?? {};
    const alignClass =
      s.align === "center" ? "text-center items-center" : s.align === "right" ? "text-right items-end" : "";
    const styleObj: CSSProperties = {
      ...(s.bgColor ? { backgroundColor: s.bgColor } : {}),
      ...(s.textColor ? { color: s.textColor } : {}),
    };
    const padCls = PAD_CLASSES[s.padding ?? "none"] ?? "";
    const radCls = RADIUS_CLASSES[s.borderRadius ?? "xl"] ?? "rounded-2xl";

    switch (node.widgetType) {
      case "heading": {
        const sizeCls =
          s.fontSize === "2xl"
            ? "text-3xl @xl:text-5xl"
            : s.fontSize === "xl"
              ? "text-2xl @xl:text-4xl"
              : s.fontSize === "lg"
                ? "text-xl @xl:text-2xl"
                : "text-lg @xl:text-xl";
        return (
          <div style={styleObj} className={`flex flex-col ${alignClass} ${padCls} ${radCls}`}>
            <InlineEditableText
              as="h2"
              editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
              value={s.heading || "Editable Heading"}
              onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
              className={`font-extrabold tracking-tight ${sizeCls}`}
            />
            {(s.subheadline || (isPreviewMode && onInlineUpdateWidget)) && (
              <InlineEditableText
                as="p"
                editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                value={s.subheadline || ""}
                placeholder="Click to add subheadline..."
                onChange={(val) => onInlineUpdateWidget?.(node.id, { subheadline: val })}
                className="mt-1.5 text-sm opacity-80"
              />
            )}
          </div>
        );
      }

      case "text":
        return (
          <div style={styleObj} className={`flex flex-col ${alignClass} ${padCls} ${radCls}`}>
            {(s.heading || (isPreviewMode && onInlineUpdateWidget && selectedBlock === node.id)) && (
              <InlineEditableText
                as="h3"
                editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                value={s.heading || ""}
                placeholder="Optional heading..."
                onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
                className="mb-1.5 text-lg font-bold"
              />
            )}
            <InlineEditableText
              as="p"
              multiline
              richText
              editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
              value={s.body || (isPreviewMode && selectedBlock === node.id ? "Click to edit this paragraph block..." : "")}
              placeholder="Click to edit paragraph..."
              onChange={(val) => onInlineUpdateWidget?.(node.id, { body: val })}
              className="whitespace-pre-line text-sm leading-7 opacity-85"
            />
          </div>
        );

      case "image":
        return (
          <div style={styleObj} className={`overflow-hidden border border-border/70 bg-card shadow-sm ${radCls} ${padCls}`}>
            {s.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={s.imageUrl}
                alt={s.heading || "Visual block"}
                className="aspect-[16/10] w-full rounded-xl object-cover"
              />
            ) : (
              <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                Pick an Unsplash stock or ImageKit photo in Inspect
              </div>
            )}
            {s.heading && <p className="pt-2.5 text-xs font-semibold opacity-80">{s.heading}</p>}
          </div>
        );

      case "button": {
        const sizeCls =
          s.buttonSize === "xl"
            ? "min-h-14 px-8 py-3.5 text-base"
            : s.buttonSize === "lg"
              ? "min-h-12 px-7 py-3 text-sm"
              : s.buttonSize === "sm"
                ? "min-h-9 px-4 py-1.5 text-xs"
                : "min-h-11 px-6 py-2.5 text-sm";
        const radBtnCls =
          s.borderRadius === "none"
            ? "rounded-none"
            : s.borderRadius === "md"
              ? "rounded-lg"
              : s.borderRadius === "xl"
                ? "rounded-xl"
                : "rounded-full";

        const buttonItems = s.buttons
          ? s.buttons
          : [
              {
                id: "primary",
                text: s.buttonText || "Get Started",
                href: s.buttonHref || "#contact",
                variant: s.buttonVariant || "solid",
                bgColor: s.bgColor,
                textColor: s.textColor,
                fullWidth: s.buttonWidth === "full",
              },
            ];

        const justifyCls =
          s.align === "center"
            ? "justify-center"
            : s.align === "right"
              ? "justify-end"
              : "justify-start";

        const updateBtnList = (next: typeof buttonItems) => {
          onInlineUpdateWidget?.(node.id, { buttons: next });
        };

        return (
          <div className={`flex flex-wrap items-center gap-3 ${justifyCls} ${padCls}`}>
            {buttonItems.map((btn, idx) => {
              const btnBg = btn.bgColor || s.bgColor || accent;
              const btnColor = btn.textColor || s.textColor || "#ffffff";
              const isFull = btn.fullWidth || s.buttonWidth === "full";
              const variant = btn.variant || s.buttonVariant || "solid";
              const btnStyle: CSSProperties =
                variant === "outline"
                  ? { borderColor: btnBg, color: btnBg, borderWidth: 2, backgroundColor: "transparent" }
                  : variant === "ghost"
                    ? { color: btnBg, backgroundColor: `${btnBg}15` }
                    : { backgroundColor: btnBg, color: btnColor };

              return (
                <div
                  key={btn.id || idx}
                  className={`group/btn relative inline-flex ${isFull ? "w-full flex-1 basis-full" : "w-fit"}`}
                >
                  <SmartLink
                    href={resolveStorefrontHref(btn.href, site.slug, "#contact")}
                    onClick={(e) => {
                      if (isPreviewMode) e.preventDefault();
                    }}
                    style={btnStyle}
                    className={`inline-flex items-center justify-center gap-2 font-bold shadow-sm transition hover:opacity-90 ${sizeCls} ${radBtnCls} ${
                      isFull ? "w-full" : "w-fit"
                    }`}
                  >
                    {isPreviewMode && onInlineUpdateWidget ? (
                      <InlineEditableText
                        as="span"
                        editable
                        value={btn.text}
                        onChange={(val) => {
                          const next = buttonItems.map((b, i) => (i === idx ? { ...b, text: val } : b));
                          updateBtnList(next);
                        }}
                      />
                    ) : (
                      <span>{btn.text}</span>
                    )}
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </SmartLink>
                  {isPreviewMode && onInlineUpdateWidget && (
                    <button
                      type="button"
                      title="Delete this button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const next = buttonItems.filter((_, i) => i !== idx);
                        if (next.length === 0) {
                          onDeleteBlock?.(node.id);
                        } else {
                          updateBtnList(next);
                        }
                      }}
                      className="absolute -right-2 -top-2 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white opacity-0 shadow transition-opacity group-hover/btn:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
            {isPreviewMode && onInlineUpdateWidget && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  updateBtnList([
                    ...buttonItems,
                    {
                      id: `btn-${buttonItems.length + 1}-${Date.now().toString(36)}`,
                      text: `Button ${buttonItems.length + 1}`,
                      href: "#contact",
                      variant: buttonItems.length % 2 === 1 ? "outline" : "solid",
                      fullWidth: false,
                    },
                  ]);
                }}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-dashed border-blue-500/60 bg-blue-500/5 px-3 text-xs font-semibold text-blue-600 hover:bg-blue-500/15"
                title="Add another button side-by-side"
              >
                <Plus className="h-3.5 w-3.5" /> Add Button
              </button>
            )}
          </div>
        );
      }

      case "cta":
        return (
          <section
            style={{ backgroundColor: s.bgColor || accent, color: s.textColor || "#ffffff" }}
            className={`${radCls} ${PAD_CLASSES[s.padding ?? "lg"]} shadow-xl`}
          >
            <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-center @2xl:justify-between">
              <div className="space-y-1.5">
                <InlineEditableText
                  as="h2"
                  editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                  value={s.heading || "Ready to take the next step?"}
                  onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
                  className="text-2xl font-black tracking-tight"
                />
                {(s.body || (isPreviewMode && onInlineUpdateWidget)) && (
                  <InlineEditableText
                    as="p"
                    multiline
                    richText
                    editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                    value={s.body || ""}
                    placeholder="Click to add supporting description..."
                    onChange={(val) => onInlineUpdateWidget?.(node.id, { body: val })}
                    className="text-sm opacity-90"
                  />
                )}
              </div>
              <SmartLink
                href={resolveStorefrontHref(s.buttonHref, site.slug, "#contact")}
                onClick={(e) => {
                  if (isPreviewMode) e.preventDefault();
                }}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-slate-950 shadow-md transition hover:bg-slate-100"
              >
                {isPreviewMode && onInlineUpdateWidget ? (
                  <InlineEditableText
                    as="span"
                    editable
                    value={s.buttonText || "Claim Offer"}
                    onChange={(val) => onInlineUpdateWidget(node.id, { buttonText: val })}
                  />
                ) : (
                  <span>{s.buttonText || "Claim Offer"}</span>
                )}
                <ArrowRight className="h-4 w-4" />
              </SmartLink>
            </div>
          </section>
        );

      case "divider":
        return <div className="my-2 h-px w-full bg-border/80" />;

      case "spacer":
        return <div style={{ height: `${s.height ?? 32}px` }} className="w-full" />;

      case "video": {
        const rawUrl = s.videoUrl || "";
        const youtubeMatch = rawUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
        const embedUrl = youtubeMatch ? `https://www.youtube.com/embed/${youtubeMatch[1]}` : rawUrl;
        return (
          <div style={styleObj} className={`overflow-hidden border border-border/70 bg-card shadow-sm ${radCls} ${padCls}`}>
            {embedUrl ? (
              <div className="aspect-video w-full">
                <iframe
                  src={embedUrl}
                  title={s.heading || "Embedded video"}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="flex aspect-video w-full items-center justify-center bg-muted/40 text-xs text-muted-foreground">
                Add a YouTube or video URL in the Inspector
              </div>
            )}
          </div>
        );
      }

      case "pricing": {
        const plans =
          s.pricingPlans && s.pricingPlans.length > 0
            ? s.pricingPlans
            : [
                {
                  name: "Starter",
                  price: "₹999",
                  description: "Essential package for individuals",
                  features: ["Core access", "Email support"],
                  ctaText: "Get Started",
                },
                {
                  name: "Pro",
                  price: "₹2,499",
                  description: "Best for growing teams",
                  features: ["Everything in Starter", "Priority support", "Customizations"],
                  ctaText: "Choose Pro",
                  highlighted: true,
                },
              ];
        const gridColsCls =
          plans.length === 1
            ? "grid-cols-1"
            : plans.length === 2
              ? "grid-cols-1 @2xl:grid-cols-2"
              : "grid-cols-1 @2xl:grid-cols-2 @4xl:grid-cols-3";
        const updatePlans = (next: typeof plans) => {
          onInlineUpdateWidget?.(node.id, { pricingPlans: next });
        };

        return (
          <section style={styleObj} className={`space-y-4 ${padCls} ${radCls}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {(s.heading || (isPreviewMode && onInlineUpdateWidget)) && (
                <InlineEditableText
                  as="h2"
                  editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                  value={s.heading || "Choose Your Plan"}
                  onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
                  className="text-2xl font-extrabold tracking-tight"
                />
              )}
              {isPreviewMode && onInlineUpdateWidget && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updatePlans([
                      ...plans,
                      {
                        name: `Plan ${plans.length + 1}`,
                        price: "₹1,499",
                        description: "Describe what is included",
                        features: ["Feature 1", "Feature 2"],
                        ctaText: "Select Plan",
                      },
                    ]);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-blue-500/60 bg-blue-500/5 px-3 text-xs font-semibold text-blue-600 hover:bg-blue-500/15"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Plan
                </button>
              )}
            </div>
            <div className={`grid gap-4 ${gridColsCls}`}>
              {plans.map((plan, idx) => (
                <div
                  key={`${plan.name}-${idx}`}
                  className={`group/plan relative flex flex-col justify-between rounded-2xl border p-5 ${
                    plan.highlighted ? "border-primary bg-primary/5 shadow-md" : "border-border/70 bg-card"
                  }`}
                >
                  {isPreviewMode && onInlineUpdateWidget && plans.length > 1 && (
                    <button
                      type="button"
                      title="Delete plan"
                      onClick={(e) => {
                        e.stopPropagation();
                        updatePlans(plans.filter((_, i) => i !== idx));
                      }}
                      className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white opacity-0 shadow transition-opacity group-hover/plan:opacity-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <div>
                    <InlineEditableText
                      as="h3"
                      editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                      value={plan.name}
                      onChange={(val) =>
                        updatePlans(plans.map((p, i) => (i === idx ? { ...p, name: val } : p)))
                      }
                      className="text-base font-bold"
                    />
                    <div className="mt-1 text-2xl font-black" style={{ color: accent }}>
                      <InlineEditableText
                        as="span"
                        editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                        value={plan.price}
                        onChange={(val) =>
                          updatePlans(plans.map((p, i) => (i === idx ? { ...p, price: val } : p)))
                        }
                      />
                    </div>
                    {(plan.description || (isPreviewMode && onInlineUpdateWidget)) && (
                      <InlineEditableText
                        as="p"
                        multiline
                        editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                        value={plan.description || ""}
                        placeholder="Add plan summary..."
                        onChange={(val) =>
                          updatePlans(
                            plans.map((p, i) => (i === idx ? { ...p, description: val } : p))
                          )
                        }
                        className="mt-1.5 text-xs text-muted-foreground"
                      />
                    )}
                    {plan.features && plan.features.length > 0 && (
                      <ul className="mt-3 space-y-1.5 text-xs">
                        {plan.features.map((feat, fIdx) => (
                          <li key={fIdx} className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} />
                            {feat}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <SmartLink
                    href={resolveStorefrontHref(s.buttonHref, site.slug, "#contact")}
                    onClick={(e) => {
                      if (isPreviewMode) e.preventDefault();
                    }}
                    className="mt-4 inline-flex items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    {isPreviewMode && onInlineUpdateWidget ? (
                      <InlineEditableText
                        as="span"
                        editable
                        value={plan.ctaText || "Select Plan"}
                        onChange={(val) =>
                          updatePlans(plans.map((p, i) => (i === idx ? { ...p, ctaText: val } : p)))
                        }
                      />
                    ) : (
                      <span>{plan.ctaText || "Select Plan"}</span>
                    )}
                  </SmartLink>
                </div>
              ))}
            </div>
          </section>
        );
      }

      case "booking":
        return (
          <section style={styleObj} className={`rounded-2xl border border-border/70 bg-card p-6 shadow-sm ${radCls} ${padCls}`}>
            <InlineEditableText
              as="h2"
              editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
              value={s.heading || "Book an Appointment"}
              onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
              className="text-xl font-bold"
            />
            <InlineEditableText
              as="p"
              multiline
              richText
              editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
              value={s.subheadline || "Select a service and preferred time slot to confirm your booking."}
              onChange={(val) => onInlineUpdateWidget?.(node.id, { subheadline: val })}
              className="mt-1 text-sm text-muted-foreground"
            />
            <div className="mt-4 flex flex-wrap gap-3">
              <SmartLink
                href={resolveStorefrontHref(s.buttonHref, site.slug, "#services")}
                onClick={(e) => {
                  if (isPreviewMode) e.preventDefault();
                }}
                className="inline-flex items-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
                style={{ backgroundColor: accent }}
              >
                {isPreviewMode && onInlineUpdateWidget ? (
                  <InlineEditableText
                    as="span"
                    editable
                    value={s.buttonText || "View Available Slots"}
                    onChange={(val) => onInlineUpdateWidget(node.id, { buttonText: val })}
                  />
                ) : (
                  <span>{s.buttonText || "View Available Slots"}</span>
                )}
              </SmartLink>
            </div>
          </section>
        );

      case "payment":
        return (
          <div style={styleObj} className={`${radCls} ${padCls}`}>
            <PublicPaymentWidget
              slug={site.slug}
              accent={accent}
              defaultAmountInr={s.paymentAmount}
              heading={s.heading || "Quick Payment"}
              description={s.paymentDescription || s.subheadline || "Pay securely via UPI, QR Code, or Razorpay."}
              isPreview={isPreviewMode}
            />
          </div>
        );

      case "social": {
        const links = s.socialLinks && s.socialLinks.length > 0 ? s.socialLinks : [];
        return (
          <div style={styleObj} className={`flex flex-wrap items-center gap-2.5 ${padCls} ${radCls}`}>
            {links.length > 0 ? (
              links.map((item, idx) => (
                <a
                  key={`${item.platform}-${idx}`}
                  href={item.url || "#"}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={item.platform}
                  onClick={(e) => {
                    if (isPreviewMode) e.preventDefault();
                  }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-card shadow-2xs transition hover:scale-105 hover:bg-muted"
                >
                  <SocialBrandIcon platform={item.platform} className="h-5 w-5" />
                </a>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">
                Social icons are managed inside the Footer Customizer
              </span>
            )}
          </div>
        );
      }

      case "navbar":
      case "footer":
        return (
          <div style={styleObj} className={`rounded-xl border border-dashed border-border/70 bg-muted/30 p-3 text-xs text-muted-foreground ${padCls}`}>
            {node.widgetType === "navbar" ? "Navigation Bar (configured in Theme & Navbar)" : "Footer Section (configured in Theme & Footer)"}
          </div>
        );

      case "hero":
        return (
          <section style={styleObj} className={`grid gap-6 @4xl:grid-cols-[1.05fr_0.95fr] @4xl:items-center @4xl:gap-10 ${padCls} ${radCls}`}>
            <div className="space-y-4 @xl:space-y-5">
              <div
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                style={{ backgroundColor: `${accent}18`, color: accent }}
              >
                <Sparkles className="h-3.5 w-3.5" /> {industryCfg.name}
              </div>
              <InlineEditableText
                as="h1"
                editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                value={s.heading || site.sections.hero.headline}
                onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
                className="text-2xl font-black tracking-tight @lg:text-3xl @3xl:text-5xl leading-[1.1]"
              />
              <InlineEditableText
                as="p"
                multiline
                richText
                editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                value={s.subheadline || site.sections.hero.subheadline}
                onChange={(val) => onInlineUpdateWidget?.(node.id, { subheadline: val })}
                className="text-sm leading-6 text-muted-foreground @xl:text-base @xl:leading-7"
              />
              {(() => {
                const heroButtons = s.buttons
                  ? s.buttons
                  : [
                      {
                        id: "hero-primary",
                        text: s.buttonText || site.sections.hero.ctaText,
                        href: s.buttonHref || "#contact",
                        variant: "solid" as const,
                      },
                      ...(site.sections.showServices
                        ? [
                            {
                              id: "hero-secondary",
                              text: `Explore ${industryCfg.terminology.servicePlural}`,
                              href: "#services",
                              variant: "outline" as const,
                            },
                          ]
                        : []),
                    ];

                return (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {heroButtons.map((hb, idx) => (
                      <div key={hb.id || idx} className="group/hbtn relative inline-flex">
                        <SmartLink
                          href={resolveStorefrontHref(hb.href, site.slug)}
                          onClick={(e) => {
                            if (isPreviewMode) e.preventDefault();
                          }}
                          className="inline-flex h-10 items-center rounded-full px-5 text-xs font-semibold shadow-sm transition hover:opacity-95 @xl:h-11 @xl:px-6 @xl:text-sm"
                          style={
                            hb.variant === "outline"
                              ? { border: "1px solid var(--border)", backgroundColor: "transparent" }
                              : { backgroundColor: accent, color: "#ffffff" }
                          }
                        >
                          {isPreviewMode && onInlineUpdateWidget ? (
                            <InlineEditableText
                              as="span"
                              editable
                              value={hb.text}
                              onChange={(val) => {
                                const next = heroButtons.map((b, i) => (i === idx ? { ...b, text: val } : b));
                                onInlineUpdateWidget(node.id, { buttons: next });
                              }}
                            />
                          ) : (
                            <span>{hb.text}</span>
                          )}
                        </SmartLink>
                        {isPreviewMode && onInlineUpdateWidget && (
                          <div className="absolute -right-2 -top-2 z-20 flex items-center gap-0.5 opacity-0 transition-opacity group-hover/hbtn:opacity-100">
                            <button
                              type="button"
                              title={`Edit link (${hb.href || "#contact"})`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingHeroBtnLinkIdx((cur) => (cur === idx ? null : idx));
                              }}
                              className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow hover:bg-blue-700"
                            >
                              <Link2 className="h-2.5 w-2.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete hero button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const next = heroButtons.filter((_, i) => i !== idx);
                                onInlineUpdateWidget(node.id, { buttons: next });
                                setEditingHeroBtnLinkIdx(null);
                              }}
                              className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white shadow hover:bg-rose-700"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                        {isPreviewMode && onInlineUpdateWidget && editingHeroBtnLinkIdx === idx && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute left-0 top-full z-30 mt-2 w-64 rounded-xl border border-border bg-card p-2.5 text-foreground shadow-xl"
                          >
                            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              Button Hyperlink Target
                            </p>
                            <input
                              type="text"
                              value={hb.href}
                              onChange={(e) => {
                                const next = heroButtons.map((b, i) =>
                                  i === idx ? { ...b, href: e.target.value } : b
                                );
                                onInlineUpdateWidget(node.id, { buttons: next });
                              }}
                              placeholder="#contact, /courses, https://..."
                              className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
                            />
                            <div className="mt-2 flex flex-wrap gap-1">
                              {[
                                { label: "Contact", href: "#contact" },
                                { label: "Services", href: "#services" },
                                { label: "Courses", href: "/courses" },
                                { label: "About", href: "/about" },
                                { label: "Sign Up", href: "/learn/sign-up" },
                              ].map((preset) => (
                                <button
                                  key={preset.href}
                                  type="button"
                                  onClick={() => {
                                    const next = heroButtons.map((b, i) =>
                                      i === idx ? { ...b, href: preset.href } : b
                                    );
                                    onInlineUpdateWidget(node.id, { buttons: next });
                                  }}
                                  className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium hover:bg-primary/15 hover:text-primary"
                                >
                                  {preset.label}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => setEditingHeroBtnLinkIdx(null)}
                                className="ml-auto rounded-md bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground"
                              >
                                Done
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                    {isPreviewMode && onInlineUpdateWidget && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInlineUpdateWidget(node.id, {
                            buttons: [
                              ...heroButtons,
                              {
                                id: `hero-btn-${heroButtons.length + 1}-${Date.now().toString(36)}`,
                                text: "New Button",
                                href: "#contact",
                                variant: heroButtons.length % 2 === 1 ? "outline" : "solid",
                              },
                            ],
                          });
                        }}
                        className="inline-flex h-9 items-center gap-1 rounded-full border border-dashed border-blue-500/60 bg-blue-500/5 px-3 text-xs font-semibold text-blue-600 hover:bg-blue-500/15"
                        title="Add button side-by-side"
                      >
                        <Plus className="h-3.5 w-3.5" /> Button
                      </button>
                    )}
                  </div>
                );
              })()}
              <div className="flex flex-wrap gap-4 pt-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Instant Inquiry & Booking
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Flexible Plans
                </span>
              </div>
            </div>

            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl border border-border/70 shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={s.imageUrl || heroImg}
                alt={site.branding.businessName}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent" />
            </div>
          </section>
        );

      case "about":
        return (
          <section
            id="about"
            style={styleObj}
            className="rounded-3xl border border-border/70 bg-card/80 p-6 shadow-sm backdrop-blur @xl:p-10"
          >
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                About Us
              </p>
              <InlineEditableText
                as="h2"
                editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                value={s.heading || site.sections.about.title}
                onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
                className="text-xl font-bold tracking-tight @xl:text-3xl"
              />
              <InlineEditableText
                as="p"
                multiline
                richText
                editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                value={s.body || site.sections.about.body}
                onChange={(val) => onInlineUpdateWidget?.(node.id, { body: val })}
                className="text-sm leading-6 text-muted-foreground @xl:text-base @xl:leading-7"
              />
            </div>
          </section>
        );

      case "courses": {
        const courseList = site.courses ?? [];
        const coursesHref = `/site/${site.slug}/courses`;
        const studentSignUpHref = `/learn/sign-up?next=${encodeURIComponent(coursesHref)}`;
        const studentLoginHref = `/learn/sign-in?next=${encodeURIComponent(coursesHref)}`;
        return (
          <section id="courses" style={styleObj} className={`space-y-6 ${padCls}`}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                  LMS & Online Courses
                </p>
                <InlineEditableText
                  as="h2"
                  editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                  value={s.heading || "Featured Courses & Cohorts"}
                  onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
                  className="text-xl font-extrabold tracking-tight @xl:text-3xl"
                />
                <InlineEditableText
                  as="p"
                  multiline
                  editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                  value={
                    s.subheadline ||
                    "Learn step-by-step with video modules, downloadable resources, and Startify student access."
                  }
                  onChange={(val) => onInlineUpdateWidget?.(node.id, { subheadline: val })}
                  className="text-xs text-muted-foreground @xl:text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SmartLink
                  href={studentSignUpHref}
                  onClick={(e) => {
                    if (isPreviewMode) e.preventDefault();
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-xs font-semibold hover:bg-muted"
                >
                  <UserPlus className="h-3.5 w-3.5" style={{ color: accent }} />
                  Student Sign Up
                </SmartLink>
                <SmartLink
                  href={studentLoginHref}
                  onClick={(e) => {
                    if (isPreviewMode) e.preventDefault();
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-xs font-semibold hover:bg-muted"
                >
                  <GraduationCap className="h-3.5 w-3.5" style={{ color: accent }} />
                  Student Login
                </SmartLink>
                <SmartLink
                  href={coursesHref}
                  onClick={(e) => {
                    if (isPreviewMode) e.preventDefault();
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white shadow-sm hover:opacity-90"
                  style={{ backgroundColor: accent }}
                >
                  All Courses
                  <ArrowRight className="h-3.5 w-3.5" />
                </SmartLink>
              </div>
            </div>

            {courseList.length === 0 ? (
              <Card className="border-dashed border-border/70 p-8 text-center text-sm text-muted-foreground">
                Publish courses inside <strong>Courses (LMS)</strong> in your dashboard to showcase them live here.
              </Card>
            ) : (
              <div className="grid gap-5 @xl:grid-cols-2 @4xl:grid-cols-3">
                {courseList.map((course) => {
                  const effectiveMinor =
                    typeof course.discountedPriceMinor === "number"
                      ? course.discountedPriceMinor
                      : course.priceMinor;
                  const hasDiscount =
                    typeof course.discountedPriceMinor === "number" &&
                    course.discountedPriceMinor < course.priceMinor;
                  const detailHref = `/site/${site.slug}/courses/${course.slug || course.id}`;

                  return (
                    <Card
                      key={course.id}
                      className="group flex flex-col overflow-hidden rounded-2xl border-border/70 bg-card/90 p-0 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
                    >
                      <SmartLink
                        href={detailHref}
                        target={isPreviewMode ? "_blank" : undefined}
                        onClick={(e) => {
                          if (isPreviewMode) e.stopPropagation();
                        }}
                        className="relative block aspect-[16/9] w-full overflow-hidden bg-muted"
                      >
                        {course.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={course.thumbnailUrl}
                            alt={course.title}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div
                            className="flex h-full items-center justify-center"
                            style={{ backgroundColor: `${accent}15`, color: accent }}
                          >
                            <GraduationCap className="h-10 w-10" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                        <Badge className="absolute left-3 top-3 bg-background/90 text-foreground backdrop-blur">
                          {course.level}
                        </Badge>
                        {course.category && (
                          <Badge className="absolute right-3 top-3 bg-slate-900/80 text-white backdrop-blur">
                            {course.category}
                          </Badge>
                        )}
                        <span
                          className="absolute bottom-3 right-3 rounded-full px-3 py-1 text-xs font-bold text-white shadow"
                          style={{ backgroundColor: accent }}
                        >
                          {effectiveMinor === 0
                            ? "Free"
                            : formatMoney(effectiveMinor, course.currency || site.currency)}
                        </span>
                      </SmartLink>

                      <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
                        <div className="space-y-2">
                          <SmartLink
                            href={detailHref}
                            target={isPreviewMode ? "_blank" : undefined}
                            onClick={(e) => {
                              if (isPreviewMode) e.stopPropagation();
                            }}
                            className="hover:underline"
                          >
                            <h3 className="line-clamp-2 text-base font-bold leading-snug @xl:text-lg">
                              {course.title}
                            </h3>
                          </SmartLink>
                          {course.subtitle && (
                            <p className="line-clamp-2 text-xs text-muted-foreground">{course.subtitle}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-muted-foreground">
                            <span>By {course.instructorName}</span>
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="h-3 w-3" />
                              {course.totalLessons} lessons
                            </span>
                            {course.durationText && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {course.durationText}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-border/60 pt-3">
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-sm font-extrabold">
                              {effectiveMinor === 0
                                ? "Free"
                                : formatMoney(effectiveMinor, course.currency || site.currency)}
                            </span>
                            {hasDiscount && (
                              <span className="text-[11px] text-muted-foreground line-through">
                                {formatMoney(course.priceMinor, course.currency || site.currency)}
                              </span>
                            )}
                          </div>
                          <SmartLink
                            href={detailHref}
                            target={isPreviewMode ? "_blank" : undefined}
                            onClick={(e) => {
                              if (isPreviewMode) e.stopPropagation();
                            }}
                            className="inline-flex h-8 items-center rounded-full px-3.5 text-xs font-semibold text-white shadow-xs transition hover:opacity-90"
                            style={{ backgroundColor: accent }}
                          >
                            Enroll Now
                          </SmartLink>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        );
      }

      case "services":
        return (
          <section id="services" style={styleObj} className={`space-y-6 ${padCls}`}>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                Catalog
              </p>
              <InlineEditableText
                as="h2"
                editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                value={s.heading || site.sections.servicesTitle || `${industryCfg.terminology.servicePlural} & Pricing`}
                onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
                className="text-xl font-extrabold tracking-tight @xl:text-3xl"
              />
              <InlineEditableText
                as="p"
                multiline
                editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                value={
                  s.subheadline ||
                  site.sections.servicesSubtitle ||
                  "Explore curated programs, one-time bookings, and flexible subscription plans."
                }
                onChange={(val) => onInlineUpdateWidget?.(node.id, { subheadline: val })}
                className="text-xs text-muted-foreground @xl:text-sm"
              />
            </div>

            {site.services.length === 0 ? (
              <Card className="border-dashed border-border/70 p-8 text-center text-sm text-muted-foreground">
                Add programs or services inside your dashboard Catalog to showcase them here.
              </Card>
            ) : (
              <div className="grid gap-5 @xl:grid-cols-2 @4xl:grid-cols-3">
                {site.services.map((svc) => {
                  const imgUrl = getServiceDisplayImage(site.industry, svc.image);
                  const isSub = svc.pricingType === "SUBSCRIPTION";
                  const isFree = svc.pricingType === "FREE" || svc.priceMinor === 0;
                  const intervalSuffix = isSub
                    ? INTERVAL_SHORT[svc.billingInterval ?? "MONTHLY"] ?? "/mo"
                    : "";
                  const detailHref = `/site/${site.slug}/services/${svc.id}`;

                  return (
                    <Card
                      key={svc.id}
                      className="group flex flex-col overflow-hidden rounded-2xl border-border/70 bg-card/90 p-0 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
                    >
                      <Link
                        href={detailHref}
                        target={isPreviewMode ? "_blank" : undefined}
                        onClick={(e) => {
                          if (isPreviewMode) e.stopPropagation();
                        }}
                        className="relative aspect-[16/9] w-full overflow-hidden block"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imgUrl}
                          alt={svc.name}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                        <Badge className="absolute left-3 top-3 bg-background/90 text-foreground backdrop-blur">
                          {svc.category}
                        </Badge>
                        {isSub && (
                          <Badge className="absolute right-3 top-3 bg-blue-600/95 text-white">
                            <Repeat className="mr-1 h-2.5 w-2.5" /> Subscription
                          </Badge>
                        )}
                        <span
                          className="absolute bottom-3 right-3 rounded-full px-3 py-1 text-xs font-bold text-white shadow"
                          style={{ backgroundColor: accent }}
                        >
                          {!site.sections.showPricing
                            ? "Custom Quote"
                            : isFree
                              ? "Free"
                              : `${formatMoney(svc.priceMinor, site.currency)}${intervalSuffix}`}
                        </span>
                      </Link>
                      <CardHeader className="p-5 pb-2">
                        <Link
                          href={detailHref}
                          target={isPreviewMode ? "_blank" : undefined}
                          onClick={(e) => {
                            if (isPreviewMode) e.stopPropagation();
                          }}
                          className="hover:underline"
                        >
                          <CardTitle className="text-base font-bold leading-snug @xl:text-lg">
                            {svc.name}
                          </CardTitle>
                        </Link>
                        {svc.description && (
                          <CardDescription className="line-clamp-2 text-xs leading-5">
                            {svc.description}
                          </CardDescription>
                        )}
                      </CardHeader>
                      <CardContent className="mt-auto flex items-center justify-between border-t border-border/50 px-5 py-3.5 text-xs">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" /> {svc.durationMinutes} min
                          </span>
                          {(svc.pricingTiers?.length ?? 0) > 1 && (
                            <span className="inline-flex items-center gap-1 font-medium text-foreground">
                              · <Layers className="h-3 w-3" /> {svc.pricingTiers!.length} plans
                            </span>
                          )}
                        </div>
                        <Link
                          href={detailHref}
                          target={isPreviewMode ? "_blank" : undefined}
                          onClick={(e) => {
                            if (isPreviewMode) e.stopPropagation();
                          }}
                          className="font-semibold hover:underline"
                          style={{ color: accent }}
                        >
                          View & Book →
                        </Link>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        );

      case "gallery":
        return (
          <section id="gallery" style={styleObj} className={`space-y-5 ${padCls}`}>
            <InlineEditableText
              as="h2"
              editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
              value={s.heading || "Gallery"}
              onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
              className="text-xl font-extrabold tracking-tight @xl:text-2xl"
            />
            {site.sections.gallery.length === 0 ? (
              <Card className="border-dashed border-border/70 p-6 text-center text-xs text-muted-foreground">
                Select this block to add Unsplash stock photos or upload your own.
              </Card>
            ) : (
              <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
                {site.sections.gallery.map((g, idx) => (
                  <div key={idx} className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={g.url}
                      alt={g.caption || "Gallery"}
                      className="aspect-[16/10] w-full object-cover"
                    />
                    {g.caption && (
                      <p className="p-3 text-xs font-medium text-muted-foreground">{g.caption}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        );

      case "testimonials":
        return (
          <section id="reviews" style={styleObj} className={`space-y-6 ${padCls}`}>
            <InlineEditableText
              as="h2"
              editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
              value={s.heading || "Client Stories"}
              onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
              className="text-xl font-extrabold tracking-tight @xl:text-2xl"
            />
            {site.sections.testimonials.length === 0 ? (
              <Card className="border-dashed border-border/70 p-6 text-center text-xs text-muted-foreground">
                Select this block to add client testimonials & star ratings.
              </Card>
            ) : (
              <div className="grid gap-4 @3xl:grid-cols-3">
                {site.sections.testimonials.map((t, i) => (
                  <Card key={i} className="rounded-2xl border-border/70">
                    <CardContent className="space-y-3 p-6">
                      <div className="flex gap-1 text-amber-400">
                        {Array.from({ length: t.rating }).map((_, idx) => (
                          <Star key={idx} className="h-4 w-4 fill-current" />
                        ))}
                      </div>
                      <p className="text-sm leading-6 text-muted-foreground">&ldquo;{t.quote}&rdquo;</p>
                      <div>
                        <p className="text-xs font-bold">{t.author}</p>
                        {t.role && <p className="text-[11px] text-muted-foreground">{t.role}</p>}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
            <PublicReviewsSection slug={site.slug} accent={accent} isPreview={isPreviewMode} />
          </section>
        );

      case "faqs":
        return (
          <section id="faqs" style={styleObj} className={`space-y-5 ${padCls}`}>
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                FAQ
              </p>
              <InlineEditableText
                as="h2"
                editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                value={s.heading || "Frequently Asked Questions"}
                onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
                className="text-xl font-extrabold tracking-tight @xl:text-3xl"
              />
              {(s.subheadline || (isPreviewMode && onInlineUpdateWidget)) && (
                <InlineEditableText
                  as="p"
                  editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                  value={s.subheadline || ""}
                  placeholder="Click to add FAQ subtitle..."
                  onChange={(val) => onInlineUpdateWidget?.(node.id, { subheadline: val })}
                  className="text-xs text-muted-foreground @xl:text-sm"
                />
              )}
            </div>
            {site.sections.faqs.length === 0 ? (
              <Card className="border-dashed border-border/70 p-6 text-center text-xs text-muted-foreground">
                Select this block to add and edit FAQ questions & answers manually.
              </Card>
            ) : (
              <div className="rounded-2xl border border-border/70 bg-card/85 px-5 py-2 shadow-xs">
                <Accordion multiple defaultValue={["faq-0"]}>
                  {site.sections.faqs.map((faq, i) => (
                    <AccordionItem key={i} value={`faq-${i}`} className="border-border/60">
                      <AccordionTrigger className="text-sm font-semibold hover:no-underline @xl:text-base">
                        {faq.question}
                      </AccordionTrigger>
                      <AccordionContent className="text-xs leading-6 text-muted-foreground @xl:text-sm">
                        {faq.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            )}
          </section>
        );

      case "contact":
        return (
          <section
            id="contact"
            style={styleObj}
            className="grid gap-6 rounded-3xl border border-border/70 bg-card/85 p-5 shadow-md backdrop-blur @xl:p-9 @4xl:grid-cols-2 @4xl:gap-8"
          >
            <div className="space-y-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                  Visit & Connect
                </p>
                <InlineEditableText
                  as="h2"
                  editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                  value={s.heading || "Get in Touch"}
                  onChange={(val) => onInlineUpdateWidget?.(node.id, { heading: val })}
                  className="mt-1 text-2xl font-extrabold tracking-tight @xl:text-3xl"
                />
                <InlineEditableText
                  as="p"
                  multiline
                  editable={Boolean(isPreviewMode && onInlineUpdateWidget)}
                  value={
                    s.subheadline ||
                    `Send an inquiry or booking request directly to ${site.branding.businessName}.`
                  }
                  onChange={(val) => onInlineUpdateWidget?.(node.id, { subheadline: val })}
                  className="mt-1 text-sm text-muted-foreground"
                />
              </div>

              <div className="space-y-3 text-sm">
                {site.branding.phone && phoneTelHref && (
                  <a
                    href={phoneTelHref}
                    onClick={(e) => {
                      if (isPreviewMode) e.preventDefault();
                    }}
                    className="group flex items-center gap-3 rounded-xl transition hover:opacity-85"
                    title="Open phone dialer"
                  >
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105"
                      style={{ backgroundColor: `${accent}18`, color: accent }}
                    >
                      <Phone className="h-4 w-4" />
                    </span>
                    <span className="font-medium group-hover:underline">{site.branding.phone}</span>
                  </a>
                )}
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => {
                      if (isPreviewMode) e.preventDefault();
                    }}
                    className="group flex items-center gap-3 rounded-xl transition hover:opacity-85"
                    title="Chat on WhatsApp"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 transition-transform group-hover:scale-105 dark:text-emerald-400">
                      <WhatsAppIcon className="h-4 w-4" />
                    </span>
                    <span className="font-medium text-emerald-600 group-hover:underline dark:text-emerald-400">
                      WhatsApp ({whatsappDisplayNumber})
                    </span>
                  </a>
                )}
                {site.branding.email && (
                  <a
                    href={`mailto:${site.branding.email}`}
                    onClick={(e) => {
                      if (isPreviewMode) e.preventDefault();
                    }}
                    className="group flex items-center gap-3"
                  >
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${accent}18`, color: accent }}
                    >
                      <Mail className="h-4 w-4" />
                    </span>
                    <span className="font-medium group-hover:underline">{site.branding.email}</span>
                  </a>
                )}
                {site.branding.address && (
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${accent}18`, color: accent }}
                    >
                      <MapPin className="h-4 w-4" />
                    </span>
                    <span className="font-medium">{site.branding.address}</span>
                  </div>
                )}

                {(phoneTelHref || whatsappHref) && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {phoneTelHref && (
                      <a
                        href={phoneTelHref}
                        onClick={(e) => {
                          if (isPreviewMode) e.preventDefault();
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-background/80 px-4 text-xs font-semibold shadow-2xs transition hover:bg-muted"
                      >
                        <Phone className="h-3.5 w-3.5" style={{ color: accent }} /> Call Now
                      </a>
                    )}
                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => {
                          if (isPreviewMode) e.preventDefault();
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#25D366] px-4 text-xs font-semibold text-white shadow-xs transition hover:opacity-90"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5" /> Chat on WhatsApp
                      </a>
                    )}
                  </div>
                )}
              </div>

              {site.sections.showMap !== false && mapEmbedUrl && (
                <div className="space-y-2">
                  <div className="overflow-hidden rounded-2xl border border-border/70 shadow-xs">
                    <iframe
                      title={`${site.branding.businessName} Map`}
                      src={mapEmbedUrl}
                      className="h-52 w-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                  {site.branding.googleMapsUrl && (
                    <a
                      href={site.branding.googleMapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                      style={{ color: accent }}
                    >
                      Open in Google Maps <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/85 p-5 shadow-xs @xl:p-6">
              <PublicContactForm slug={site.slug} accentColor={accent} />
            </div>
          </section>
        );

      case "html":
        return (
          <section
            style={styleObj}
            className={`startify-custom-html-root overflow-x-auto ${padCls} ${radCls}`}
            dangerouslySetInnerHTML={{
              __html: sanitizeCustomPageHtml(s.body || "<div class='p-6 text-sm'>Custom HTML block</div>"),
            }}
          />
        );
    }
  }

  function renderTreeNode(
    nodeId: string,
    indexInParent: number,
    siblingsCount: number
  ): ReactNode {
    const node: ElementorNode | undefined = tree.nodes[nodeId];
    if (!node) return null;

    if (node.kind === "container") {
      const c = node as ContainerNode;
      const st = c.settings;
      const isRow = st.display === "flex" && st.flexDirection === "row";
      const gridColsCls =
        st.gridColumns === 4
          ? "grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-4"
          : st.gridColumns === 3
            ? "grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3"
            : st.gridColumns === 2
              ? "grid grid-cols-1 @2xl:grid-cols-2"
              : "grid grid-cols-1";

      const justifyCls =
        st.justifyContent === "center"
          ? "justify-center"
          : st.justifyContent === "between"
            ? "justify-between"
            : st.justifyContent === "end"
              ? "justify-end"
              : "justify-start";

      const alignCls =
        st.alignItems === "center"
          ? "items-center"
          : st.alignItems === "start"
            ? "items-start"
            : st.alignItems === "end"
              ? "items-end"
              : "items-stretch";

      const layoutCls =
        st.display === "grid"
          ? `${gridColsCls} ${GAP_CLASSES[st.gap] ?? "gap-5"} ${alignCls}`
          : `flex ${
              isRow ? "flex-col @2xl:flex-row" : "flex-col"
            } ${st.wrap ? "flex-wrap" : ""} ${justifyCls} ${alignCls} ${GAP_CLASSES[st.gap] ?? "gap-5"}`;

      const containerStyle: CSSProperties = {
        ...(st.bgColor ? { backgroundColor: st.bgColor } : {}),
        ...(st.textColor ? { color: st.textColor } : {}),
      };

      const inner = (
        <div
          style={containerStyle}
          className={`${layoutCls} ${PAD_CLASSES[st.padding] ?? ""} ${
            RADIUS_CLASSES[st.borderRadius ?? "xl"] ?? "rounded-2xl"
          } ${st.border ? "border border-border/70" : ""} ${
            isPreviewMode && c.id !== tree.rootId ? "min-h-[84px]" : ""
          }`}
        >
          {c.children.length === 0 ? (
            isPreviewMode ? (
              <CanvasSlotDropzone containerId={c.id} index={0} empty />
            ) : null
          ) : isPreviewMode ? (
            st.display === "grid" ? (
              <>
                {c.children.map((childId, idx) => (
                  <div key={childId} className="min-w-0">
                    <CanvasSlotDropzone containerId={c.id} index={idx} />
                    {renderTreeNode(childId, idx, c.children.length)}
                  </div>
                ))}
                <div className="col-span-full">
                  <CanvasSlotDropzone containerId={c.id} index={c.children.length} />
                </div>
              </>
            ) : (
              <>
                <CanvasSlotDropzone containerId={c.id} index={0} horizontal={isRow} />
                {c.children.map((childId, idx) => (
                  <div key={childId} className={isRow ? "flex flex-1 min-w-0 items-stretch gap-1" : "w-full"}>
                    <div className="flex-1 min-w-0">
                      {renderTreeNode(childId, idx, c.children.length)}
                    </div>
                    <CanvasSlotDropzone containerId={c.id} index={idx + 1} horizontal={isRow} />
                  </div>
                ))}
              </>
            )
          ) : (
            c.children.map((childId, idx) => (
              <div key={childId} className={isRow ? "flex-1 min-w-0" : "min-w-0"}>
                {renderTreeNode(childId, idx, c.children.length)}
              </div>
            ))
          )}
        </div>
      );

      if (!isPreviewMode || c.id === tree.rootId) {
        return inner;
      }

      return (
        <InteractiveLayerChrome
          nodeId={c.id}
          label={`${c.label} (${st.display === "grid" ? `${st.gridColumns}-Col Grid` : `Flex ${st.flexDirection}`})`}
          isContainer
          selectedBlock={selectedBlock}
          onSelectBlock={onSelectBlock}
          onMoveBlock={onMoveBlock}
          onDuplicateBlock={onDuplicateBlock}
          onDeleteBlock={onDeleteBlock}
          canMoveUp={indexInParent > 0}
          canMoveDown={indexInParent < siblingsCount - 1}
        >
          {inner}
        </InteractiveLayerChrome>
      );
    }

    const widgetContent = renderWidgetBody(node);
    if (!isPreviewMode) {
      return widgetContent;
    }

    return (
      <InteractiveLayerChrome
        nodeId={node.id}
        label={node.label}
        selectedBlock={selectedBlock}
        onSelectBlock={onSelectBlock}
        onMoveBlock={onMoveBlock}
        onDuplicateBlock={onDuplicateBlock}
        onDeleteBlock={onDeleteBlock}
        canMoveUp={indexInParent > 0}
        canMoveDown={indexInParent < siblingsCount - 1}
      >
        {widgetContent}
      </InteractiveLayerChrome>
    );
  }

  const headerButtons: NavbarButtonItem[] = navbar.buttons
    ? navbar.buttons
    : navbar.showCta !== false && navbar.ctaLabel?.trim()
      ? [{ id: "cta-primary", label: navbar.ctaLabel, href: navbar.ctaHref || "#contact", variant: "solid" }]
      : [];

  const { setNodeRef: setNavbarDropRef, isOver: isNavbarOver } = useDroppable({
    id: "navbar-drop",
    data: { kind: "navbar" },
    disabled: !isPreviewMode,
  });

  return (
    <div
      className={`@container relative overflow-x-clip ${
        isDark ? "dark bg-slate-950 text-slate-50" : "bg-slate-50 text-slate-950"
      } min-h-full transition-colors duration-200 ${fontClass}`}
    >
      {/* Customizable Responsive Top Navbar (Container-Query Responsive + Scoped Drawer) */}
      <div
        ref={setNavbarDropRef}
        onClick={(e) => {
          if (isPreviewMode) {
            e.stopPropagation();
            onSelectBlock?.("navbar");
          }
        }}
        className={
          isPreviewMode
            ? `relative cursor-pointer ${
                isNavbarOver
                  ? "ring-2 ring-emerald-500"
                  : selectedBlock === "navbar"
                    ? "ring-2 ring-blue-500"
                    : "hover:ring-1 hover:ring-sky-400/70"
              }`
            : ""
        }
      >
        <header
          className={`${navbar.sticky ? "sticky top-0" : "relative"} z-20 border-b border-border/60 bg-background/90 backdrop-blur-xl`}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 @lg:px-6">
            <Link
              href={isPreviewMode ? "#" : `/site/${site.slug}`}
              onClick={(e) => {
                if (isPreviewMode) e.preventDefault();
              }}
              className="flex min-w-0 items-center gap-2.5"
            >
              {navbar.showLogo &&
                (site.branding.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={site.branding.logoUrl}
                    alt={site.branding.businessName}
                    className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-border"
                  />
                ) : (
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black text-white shadow-sm"
                    style={{ backgroundColor: accent }}
                  >
                    {site.branding.businessName.slice(0, 1).toUpperCase()}
                  </div>
                ))}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight @xl:text-base">
                  {site.branding.businessName}
                </p>
                {navbar.showTagline && site.branding.tagline && (
                  <p className="hidden truncate text-[11px] text-muted-foreground @xl:block">
                    {site.branding.tagline}
                  </p>
                )}
              </div>
            </Link>

            <nav className="hidden items-center gap-5 text-xs font-medium text-muted-foreground @3xl:flex">
              {navbar.links.map((item) => (
                <SmartLink
                  key={item.id}
                  href={resolveStorefrontHref(item.href, site.slug)}
                  onClick={(e) => {
                    if (isPreviewMode) e.preventDefault();
                  }}
                  className="transition-colors hover:text-foreground"
                >
                  {item.label}
                </SmartLink>
              ))}
            </nav>

            <div className="flex shrink-0 items-center gap-1.5 @xl:gap-2">
              {navbar.showThemeToggle && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleTheme();
                  }}
                  aria-label="Toggle site theme mode"
                  title={`Switch to ${isDark ? "light" : "dark"} mode`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-background/80 text-foreground transition hover:bg-muted @xl:h-9 @xl:w-9"
                >
                  {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
                </button>
              )}

              {(site.courses?.length ?? 0) > 0 &&
                !headerButtons.some((b) => b.href.includes("/learn")) && (
                  <SmartLink
                    href={`/learn/sign-up?next=${encodeURIComponent(`/site/${site.slug}/courses`)}`}
                    onClick={(e) => {
                      if (isPreviewMode) e.preventDefault();
                    }}
                    className="hidden h-9 items-center gap-1.5 rounded-full border border-border/80 bg-background/80 px-3.5 text-xs font-semibold text-foreground transition hover:bg-muted @lg:inline-flex"
                  >
                    <UserPlus className="h-3.5 w-3.5" style={{ color: accent }} />
                    Student Sign Up
                  </SmartLink>
                )}

              {headerButtons.map((btn, idx) => (
                <div key={btn.id || idx} className="group/hdrbtn relative hidden @lg:inline-flex">
                  <SmartLink
                    href={resolveStorefrontHref(btn.href, site.slug)}
                    onClick={(e) => {
                      if (isPreviewMode) {
                        e.preventDefault();
                        e.stopPropagation();
                        onSelectBlock?.("navbar");
                      }
                    }}
                    className="inline-flex h-9 items-center rounded-full px-4 text-xs font-semibold shadow-sm transition hover:opacity-90"
                    style={
                      btn.variant === "outline"
                        ? { border: `1.5px solid ${accent}`, color: accent, backgroundColor: "transparent" }
                        : { backgroundColor: accent, color: "#ffffff" }
                    }
                  >
                    {isPreviewMode && onUpdateNavbar ? (
                      <InlineEditableText
                        as="span"
                        editable
                        value={btn.label}
                        onChange={(val) => {
                          const next = headerButtons.map((b, i) => (i === idx ? { ...b, label: val } : b));
                          onUpdateNavbar({ buttons: next });
                        }}
                      />
                    ) : (
                      <span>{btn.label}</span>
                    )}
                  </SmartLink>
                  {isPreviewMode && onUpdateNavbar && (
                    <button
                      type="button"
                      title="Delete header button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const next = headerButtons.filter((_, i) => i !== idx);
                        onUpdateNavbar({
                          buttons: next,
                          showCta: next.length > 0,
                        });
                      }}
                      className="absolute -right-1.5 -top-1.5 z-20 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-white opacity-0 shadow transition-opacity group-hover/hdrbtn:opacity-100"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  )}
                </div>
              ))}
              {isPreviewMode && onUpdateNavbar && (
                <button
                  type="button"
                  title="Add header button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateNavbar({
                      showCta: true,
                      buttons: [
                        ...headerButtons,
                        {
                          id: `hdr-${headerButtons.length + 1}-${Date.now().toString(36)}`,
                          label: headerButtons.length === 0 ? "Book Now" : "Contact",
                          href: "#contact",
                          variant: headerButtons.length % 2 === 1 ? "outline" : "solid",
                        },
                      ],
                    });
                  }}
                  className="hidden h-8 items-center gap-1 rounded-full border border-dashed border-blue-500/60 bg-blue-500/5 px-2.5 text-[11px] font-semibold text-blue-600 hover:bg-blue-500/15 @lg:inline-flex"
                >
                  <Plus className="h-3 w-3" /> Btn
                </button>
              )}

              {/* Mobile / Tablet Hamburger Trigger */}
              <div className="@3xl:hidden" onClick={(e) => e.stopPropagation()}>
                {isPreviewMode ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Open navigation menu"
                    onClick={() => setSheetOpen(true)}
                    className="h-8 w-8 rounded-lg"
                  >
                    <Menu className="h-4 w-4" />
                  </Button>
                ) : (
                  <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                    <SheetTrigger
                      render={
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-label="Open navigation menu"
                          className="h-8 w-8 rounded-lg"
                        />
                      }
                    >
                      <Menu className="h-4 w-4" />
                    </SheetTrigger>
                    <SheetContent side="right" className="w-72 sm:max-w-xs">
                      <SheetHeader className="border-b border-border/60 pb-4">
                        <SheetTitle className="flex items-center gap-2.5 text-left">
                          {site.branding.logoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={site.branding.logoUrl}
                              alt={site.branding.businessName}
                              className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-border"
                            />
                          ) : (
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-black text-white"
                              style={{ backgroundColor: accent }}
                            >
                              {site.branding.businessName.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                          <span className="truncate text-sm font-bold">{site.branding.businessName}</span>
                        </SheetTitle>
                      </SheetHeader>

                      <div className="flex flex-1 flex-col gap-2 px-4 py-4">
                        {navbar.links.map((item) => (
                          <SmartLink
                            key={item.id}
                            href={resolveStorefrontHref(item.href, site.slug)}
                            onClick={() => setSheetOpen(false)}
                            className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted"
                          >
                            {item.label}
                          </SmartLink>
                        ))}
                        {(site.courses?.length ?? 0) > 0 && (
                          <SmartLink
                            href={`/learn/sign-up?next=${encodeURIComponent(`/site/${site.slug}/courses`)}`}
                            onClick={() => setSheetOpen(false)}
                            className="flex items-center gap-2 rounded-xl border border-border/60 px-3 py-2.5 text-sm font-semibold text-foreground transition hover:bg-muted"
                          >
                            <UserPlus className="h-4 w-4" style={{ color: accent }} />
                            Student Sign Up / Portal
                          </SmartLink>
                        )}

                        <div className="mt-auto space-y-2 border-t border-border/60 pt-4">
                          {navbar.showThemeToggle && (
                            <Button
                              type="button"
                              variant="outline"
                              className="w-full justify-start"
                              onClick={handleToggleTheme}
                            >
                              {isDark ? (
                                <>
                                  <Sun className="mr-2 h-4 w-4 text-amber-400" /> Switch to Light Mode
                                </>
                              ) : (
                                <>
                                  <Moon className="mr-2 h-4 w-4" /> Switch to Dark Mode
                                </>
                              )}
                            </Button>
                          )}
                          {headerButtons.map((btn) => (
                            <SmartLink
                              key={btn.id}
                              href={resolveStorefrontHref(btn.href, site.slug)}
                              onClick={() => setSheetOpen(false)}
                              className="inline-flex h-10 w-full items-center justify-center rounded-xl px-4 text-xs font-semibold"
                              style={
                                btn.variant === "outline"
                                  ? { border: `1.5px solid ${accent}`, color: accent }
                                  : { backgroundColor: accent, color: "#ffffff" }
                              }
                            >
                              {btn.label}
                            </SmartLink>
                          ))}
                        </div>
                      </div>
                    </SheetContent>
                  </Sheet>
                )}
              </div>
            </div>
          </div>
        </header>
      </div>

      {/* Scoped Mobile/Tablet Navigation Drawer inside Preview Frame */}
      {isPreviewMode && sheetOpen && (
        <div
          className="absolute inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]"
          onClick={(e) => {
            e.stopPropagation();
            setSheetOpen(false);
          }}
        >
          <div
            className="flex h-full w-72 max-w-[85%] flex-col border-l border-border bg-background text-foreground shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border/60 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                {site.branding.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={site.branding.logoUrl}
                    alt={site.branding.businessName}
                    className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-border"
                  />
                ) : (
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-black text-white"
                    style={{ backgroundColor: accent }}
                  >
                    {site.branding.businessName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="truncate text-sm font-bold">{site.branding.businessName}</span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setSheetOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto px-3 py-4">
              {navbar.links.map((item) => (
                <a
                  key={item.id}
                  href={resolveStorefrontHref(item.href, site.slug)}
                  onClick={(e) => {
                    e.preventDefault();
                    setSheetOpen(false);
                  }}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted"
                >
                  {item.label}
                </a>
              ))}

              <div className="mt-auto space-y-2 border-t border-border/60 pt-4">
                {navbar.showThemeToggle && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-start"
                    onClick={handleToggleTheme}
                  >
                    {isDark ? (
                      <>
                        <Sun className="mr-2 h-4 w-4 text-amber-400" /> Switch to Light Mode
                      </>
                    ) : (
                      <>
                        <Moon className="mr-2 h-4 w-4" /> Switch to Dark Mode
                      </>
                    )}
                  </Button>
                )}
                {headerButtons.map((btn) => (
                  <a
                    key={btn.id}
                    href={resolveStorefrontHref(btn.href, site.slug)}
                    onClick={(e) => {
                      e.preventDefault();
                      setSheetOpen(false);
                    }}
                    className="inline-flex h-10 w-full items-center justify-center rounded-xl px-4 text-xs font-semibold"
                    style={
                      btn.variant === "outline"
                        ? { border: `1.5px solid ${accent}`, color: accent }
                        : { backgroundColor: accent, color: "#ffffff" }
                    }
                  >
                    {btn.label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Recursive Layer-by-Layer Flexbox & Grid Canvas (or Sanitized Custom HTML Page) */}
      <main className="mx-auto max-w-6xl px-4 py-8 @lg:px-6 @lg:py-12">
        {typeof customHtmlOverride === "string" ? (
          <div
            className="startify-custom-html-root min-h-[260px]"
            dangerouslySetInnerHTML={{
              __html: sanitizeCustomPageHtml(
                customHtmlOverride ||
                  "<div class='rounded-2xl border border-dashed p-10 text-center text-sm opacity-75'>Empty custom HTML page. Open HTML Code Editor to paste or import HTML.</div>"
              ),
            }}
          />
        ) : (
          renderTreeNode(tree.rootId, 0, 1)
        )}
      </main>

      {/* Floating Left-Side Stacked WhatsApp & Phone Dialer Dock */}
      {(whatsappHref || phoneTelHref) && (
        <div
          className={
            isPreviewMode
              ? "sticky bottom-6 left-6 z-30 mb-6 ml-6 inline-flex flex-col items-center gap-3.5 print:hidden"
              : "fixed bottom-6 left-6 z-40 flex flex-col items-center gap-3.5 print:hidden"
          }
        >
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => {
                if (isPreviewMode) e.preventDefault();
              }}
              aria-label="Chat on WhatsApp"
              title="Chat on WhatsApp"
              className="flex h-13 w-13 items-center justify-center rounded-full bg-[#25D366] p-3 text-white shadow-xl ring-2 ring-white/25 transition hover:scale-105 hover:opacity-95 sm:h-14 sm:w-14"
            >
              <WhatsAppIcon className="h-6 w-6 sm:h-7 sm:w-7" />
            </a>
          )}
          {phoneTelHref && (
            <a
              href={phoneTelHref}
              onClick={(e) => {
                if (isPreviewMode) e.preventDefault();
              }}
              aria-label="Call Business"
              title={`Call ${site.branding.phone}`}
              style={{ backgroundColor: accent }}
              className="flex h-13 w-13 items-center justify-center rounded-full p-3 text-white shadow-xl ring-2 ring-white/25 transition hover:scale-105 hover:opacity-95 sm:h-14 sm:w-14"
            >
              <Phone className="h-6 w-6 sm:h-7 sm:w-7" />
            </a>
          )}
        </div>
      )}

      <div
        onClick={(e) => {
          if (isPreviewMode) {
            e.stopPropagation();
            onSelectBlock?.("footer");
          }
        }}
        className={
          isPreviewMode
            ? `cursor-pointer ${
                selectedBlock === "footer" ? "ring-2 ring-blue-500" : "hover:ring-1 hover:ring-sky-400/70"
              }`
            : ""
        }
      >
        <footer className="border-t border-border/60 bg-card/50 px-4 py-10 @lg:px-6">
          <div className="mx-auto max-w-6xl space-y-6">
            {(() => {
              const footerLinks = site.sections.footer?.links ?? [];
              const footerSocials = site.sections.footer?.socialLinks ?? [];
              const hasFooterLinks = footerLinks.length > 0;
              const hasSocialLinks = footerSocials.length > 0;

              const renderSocialRow = (alignRight: boolean) => (
                <div
                  className={`flex flex-wrap items-center gap-2.5 ${
                    alignRight ? "@xl:justify-end" : "pt-1"
                  }`}
                >
                  {footerSocials.map((soc) => (
                    <a
                      key={soc.id}
                      href={soc.url || "#"}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={soc.platform}
                      title={soc.platform.toUpperCase()}
                      onClick={(e) => {
                        if (isPreviewMode) e.preventDefault();
                      }}
                      style={{
                        color: accent,
                        borderColor: `${accent}35`,
                        backgroundColor: `${accent}12`,
                      }}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border shadow-2xs transition hover:scale-105"
                    >
                      <SocialBrandIcon platform={soc.platform} className="h-4 w-4" />
                    </a>
                  ))}
                </div>
              );

              return (
                <div className="flex flex-col gap-6 @xl:flex-row @xl:items-start @xl:justify-between">
                  {/* Left Footer Brand (Logo OR Initial Fallback) + Social Icons when links exist */}
                  <div className="max-w-md space-y-3">
                    <div className="flex items-center gap-3">
                      {site.sections.footer?.showLogo !== false &&
                        (site.branding.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={site.branding.logoUrl}
                            alt={site.branding.businessName}
                            className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-border"
                          />
                        ) : (
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-black text-white shadow-xs"
                            style={{ backgroundColor: accent }}
                          >
                            {site.branding.businessName.slice(0, 1).toUpperCase()}
                          </div>
                        ))}
                      <div>
                        <p className="text-base font-bold tracking-tight">{site.branding.businessName}</p>
                        {(site.sections.footer?.tagline || site.branding.tagline) && (
                          <p className="text-xs text-muted-foreground">
                            {site.sections.footer?.tagline || site.branding.tagline}
                          </p>
                        )}
                      </div>
                    </div>

                    {hasFooterLinks && hasSocialLinks && renderSocialRow(false)}
                  </div>

                  {/* Right Side: Footer Links, OR Social Icons if no Footer Links are set */}
                  {hasFooterLinks ? (
                    <nav
                      aria-label="Footer navigation"
                      className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-muted-foreground @xl:justify-end"
                    >
                      {footerLinks.map((lnk) => (
                        <SmartLink
                          key={lnk.id}
                          href={resolveStorefrontHref(lnk.href, site.slug)}
                          onClick={(e) => {
                            if (isPreviewMode) e.preventDefault();
                          }}
                          className="transition-colors hover:text-foreground"
                        >
                          {lnk.label}
                        </SmartLink>
                      ))}
                    </nav>
                  ) : (
                    hasSocialLinks && renderSocialRow(true)
                  )}
                </div>
              );
            })()}

            {/* Optional Footer Highlight Images Strip */}
            {(site.sections.footer?.images?.length ?? 0) > 0 && (
              <div className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @3xl:grid-cols-4">
                {site.sections.footer!.images.map((img, i) => (
                  <div
                    key={i}
                    className="overflow-hidden rounded-xl border border-border/70 bg-background shadow-2xs"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.caption || "Footer highlight"}
                      className="aspect-[16/10] w-full object-cover"
                    />
                    {img.caption && (
                      <p className="truncate px-2 py-1 text-[10px] text-muted-foreground">
                        {img.caption}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col items-center justify-between gap-2 border-t border-border/50 pt-5 text-xs text-muted-foreground @2xl:flex-row">
              <span>
                {site.sections.footer?.copyrightText ||
                  site.sections.footerNote ||
                  `© ${new Date().getFullYear()} ${site.branding.businessName}. All rights reserved.`}
              </span>
              <span>Powered by Startify Business OS</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
