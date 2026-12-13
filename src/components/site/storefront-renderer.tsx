"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Clock,
  Columns2,
  Copy,
  ExternalLink,
  GripVertical,
  Layers,
  Mail,
  MapPin,
  Menu,
  Moon,
  Pencil,
  Phone,
  Repeat,
  Sparkles,
  Star,
  Sun,
  Trash2,
} from "lucide-react";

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
} from "@/lib/constants/elementor-tree";
import { formatMoney } from "@/lib/money";
import { PublicContactForm } from "@/components/site/public-contact-form";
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

export interface NavbarConfig {
  showLogo: boolean;
  showTagline: boolean;
  sticky: boolean;
  showThemeToggle: boolean;
  showWhatsappCta: boolean;
  ctaLabel: string;
  links: NavbarLinkItem[];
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

  const isSelected = selectedBlock === nodeId;

  return (
    <div
      ref={setDragRef}
      onClick={(e) => {
        e.stopPropagation();
        onSelectBlock?.(nodeId);
      }}
      className={`group/el relative cursor-pointer transition-all rounded-2xl ${
        isDragging ? "opacity-40" : ""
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
  treeOverride,
  customPageTitle,
}: {
  site: StorefrontData;
  isPreviewMode?: boolean;
  selectedBlock?: ElementorBlockId | null;
  onSelectBlock?: (id: ElementorBlockId) => void;
  onMoveBlock?: (id: string, dir: "up" | "down") => void;
  onDuplicateBlock?: (id: string) => void;
  onDeleteBlock?: (id: string) => void;
  onPreviewModeChange?: (nextMode: "light" | "dark") => void;
  treeOverride?: LayoutTree;
  customPageTitle?: string;
}) {
  const [visitorModeOverride, setVisitorModeOverride] = useState<"light" | "dark" | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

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
            <h2 className={`font-extrabold tracking-tight ${sizeCls}`}>
              {s.heading || "Editable Heading"}
            </h2>
            {s.subheadline && (
              <p className="mt-1.5 text-sm opacity-80">{s.subheadline}</p>
            )}
          </div>
        );
      }

      case "text":
        return (
          <div style={styleObj} className={`flex flex-col ${alignClass} ${padCls} ${radCls}`}>
            {s.heading && <h3 className="mb-1.5 text-lg font-bold">{s.heading}</h3>}
            <p className="whitespace-pre-line text-sm leading-7 opacity-85">
              {s.body || "Double-click or use Inspect to edit this paragraph block inside your flex or grid container."}
            </p>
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

      case "button":
        return (
          <div className={`flex flex-col ${alignClass} ${padCls}`}>
            <a
              href={resolveStorefrontHref(s.buttonHref, site.slug, "#contact")}
              onClick={(e) => {
                if (isPreviewMode) e.preventDefault();
              }}
              style={{
                backgroundColor: s.bgColor || accent,
                color: s.textColor || "#ffffff",
              }}
              className="inline-flex h-11 w-fit items-center gap-2 rounded-full px-6 text-sm font-bold shadow-md transition hover:opacity-90"
            >
              {s.buttonText || "Get Started"}
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        );

      case "cta":
        return (
          <section
            style={{ backgroundColor: s.bgColor || accent, color: s.textColor || "#ffffff" }}
            className={`${radCls} ${PAD_CLASSES[s.padding ?? "lg"]} shadow-xl`}
          >
            <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-center @2xl:justify-between">
              <div className="space-y-1.5">
                <h2 className="text-2xl font-black tracking-tight">
                  {s.heading || "Ready to take the next step?"}
                </h2>
                {s.body && <p className="text-sm opacity-90">{s.body}</p>}
              </div>
              <a
                href={resolveStorefrontHref(s.buttonHref, site.slug, "#contact")}
                onClick={(e) => {
                  if (isPreviewMode) e.preventDefault();
                }}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-slate-950 shadow-md transition hover:bg-slate-100"
              >
                {s.buttonText || "Claim Offer"}
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </section>
        );

      case "divider":
        return <div className="my-2 h-px w-full bg-border/80" />;

      case "spacer":
        return <div style={{ height: `${s.height ?? 32}px` }} className="w-full" />;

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
              <h1 className="text-2xl font-black tracking-tight @lg:text-3xl @3xl:text-5xl leading-[1.1]">
                {s.heading || site.sections.hero.headline}
              </h1>
              <p className="text-sm leading-6 text-muted-foreground @xl:text-base @xl:leading-7">
                {s.subheadline || site.sections.hero.subheadline}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href={resolveStorefrontHref("#contact", site.slug)}
                  onClick={(e) => {
                    if (isPreviewMode) e.preventDefault();
                  }}
                  className="inline-flex h-10 items-center rounded-full px-5 text-xs font-semibold text-white shadow-md transition hover:opacity-95 @xl:h-11 @xl:px-6 @xl:text-sm"
                  style={{ backgroundColor: accent }}
                >
                  {s.buttonText || site.sections.hero.ctaText}
                </a>
                {site.sections.showServices && (
                  <a
                    href={resolveStorefrontHref("#services", site.slug)}
                    onClick={(e) => {
                      if (isPreviewMode) e.preventDefault();
                    }}
                    className="inline-flex h-10 items-center rounded-full border border-border bg-background/70 px-5 text-xs font-medium hover:bg-muted @xl:h-11 @xl:px-6 @xl:text-sm"
                  >
                    Explore {industryCfg.terminology.servicePlural}
                  </a>
                )}
              </div>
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
              <h2 className="text-xl font-bold tracking-tight @xl:text-3xl">
                {s.heading || site.sections.about.title}
              </h2>
              <p className="text-sm leading-6 text-muted-foreground @xl:text-base @xl:leading-7">
                {s.body || site.sections.about.body}
              </p>
            </div>
          </section>
        );

      case "services":
        return (
          <section id="services" style={styleObj} className={`space-y-6 ${padCls}`}>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                Catalog
              </p>
              <h2 className="text-xl font-extrabold tracking-tight @xl:text-3xl">
                {s.heading || site.sections.servicesTitle || `${industryCfg.terminology.servicePlural} & Pricing`}
              </h2>
              <p className="text-xs text-muted-foreground @xl:text-sm">
                {s.subheadline ||
                  site.sections.servicesSubtitle ||
                  "Explore curated programs, one-time bookings, and flexible subscription plans."}
              </p>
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
            <h2 className="text-xl font-extrabold tracking-tight @xl:text-2xl">
              {s.heading || "Gallery"}
            </h2>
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
            <h2 className="text-xl font-extrabold tracking-tight @xl:text-2xl">
              {s.heading || "Client Stories"}
            </h2>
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
          </section>
        );

      case "faqs":
        return (
          <section id="faqs" style={styleObj} className={`space-y-5 ${padCls}`}>
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                FAQ
              </p>
              <h2 className="text-xl font-extrabold tracking-tight @xl:text-3xl">
                {s.heading || "Frequently Asked Questions"}
              </h2>
              {s.subheadline && (
                <p className="text-xs text-muted-foreground @xl:text-sm">{s.subheadline}</p>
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
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight @xl:text-3xl">
                  {s.heading || "Get in Touch"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Send an inquiry or booking request directly to {site.branding.businessName}.
                </p>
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

  return (
    <div
      className={`@container ${
        isDark ? "dark bg-slate-950 text-slate-50" : "bg-slate-50 text-slate-950"
      } min-h-full transition-colors duration-200 ${fontClass}`}
    >
      {/* Customizable Responsive Top Navbar (Container-Query Responsive + Shadcn Sheet) */}
      <div
        onClick={(e) => {
          if (isPreviewMode) {
            e.stopPropagation();
            onSelectBlock?.("navbar");
          }
        }}
        className={
          isPreviewMode
            ? `relative cursor-pointer ${
                selectedBlock === "navbar" ? "ring-2 ring-blue-500" : "hover:ring-1 hover:ring-sky-400/70"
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
                <a
                  key={item.id}
                  href={resolveStorefrontHref(item.href, site.slug)}
                  onClick={(e) => {
                    if (isPreviewMode) e.preventDefault();
                  }}
                  className="transition-colors hover:text-foreground"
                >
                  {item.label}
                </a>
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

              <a
                href={resolveStorefrontHref("#contact", site.slug)}
                onClick={(e) => {
                  if (isPreviewMode) e.preventDefault();
                }}
                className="hidden h-9 items-center rounded-full px-4 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 @3xl:inline-flex"
                style={{ backgroundColor: accent }}
              >
                {navbar.ctaLabel}
              </a>

              {/* Mobile / Tablet Hamburger Sheet */}
              <div className="@3xl:hidden" onClick={(e) => e.stopPropagation()}>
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
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-black text-white"
                          style={{ backgroundColor: accent }}
                        >
                          {site.branding.businessName.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="truncate text-sm font-bold">{site.branding.businessName}</span>
                      </SheetTitle>
                    </SheetHeader>

                    <div className="flex flex-1 flex-col gap-2 px-4 py-4">
                      {navbar.links.map((item) => (
                        <a
                          key={item.id}
                          href={resolveStorefrontHref(item.href, site.slug)}
                          onClick={(e) => {
                            if (isPreviewMode) e.preventDefault();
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
                        <a
                          href={resolveStorefrontHref("#contact", site.slug)}
                          onClick={(e) => {
                            if (isPreviewMode) e.preventDefault();
                            setSheetOpen(false);
                          }}
                          className="inline-flex h-10 w-full items-center justify-center rounded-xl px-4 text-xs font-semibold text-white"
                          style={{ backgroundColor: accent }}
                        >
                          {navbar.ctaLabel}
                        </a>
                      </div>
                    </div>
                  </SheetContent>
                </Sheet>
              </div>
            </div>
          </div>
        </header>
      </div>

      {/* Recursive Layer-by-Layer Flexbox & Grid Canvas */}
      <main className="mx-auto max-w-6xl px-4 py-8 @lg:px-6 @lg:py-12">
        {customPageTitle && (
          <div className="mb-8 border-b border-border/60 pb-5">
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
              {site.branding.businessName}
            </p>
            <h1 className="mt-1 text-3xl font-black tracking-tight @xl:text-4xl">{customPageTitle}</h1>
          </div>
        )}
        {renderTreeNode(tree.rootId, 0, 1)}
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
            <div className="flex flex-col gap-6 @xl:flex-row @xl:items-start @xl:justify-between">
              {/* Left Footer Brand (Logo OR Initial Fallback) */}
              <div className="max-w-md space-y-2">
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
              </div>

              {/* Right Footer Links */}
              {(site.sections.footer?.links?.length ?? 0) > 0 && (
                <nav
                  aria-label="Footer navigation"
                  className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-muted-foreground @xl:justify-end"
                >
                  {site.sections.footer!.links.map((lnk) => (
                    <a
                      key={lnk.id}
                      href={resolveStorefrontHref(lnk.href, site.slug)}
                      onClick={(e) => {
                        if (isPreviewMode) e.preventDefault();
                      }}
                      className="transition-colors hover:text-foreground"
                    >
                      {lnk.label}
                    </a>
                  ))}
                </nav>
              )}
            </div>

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
