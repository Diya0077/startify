"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Box,
  Check,
  Code2,
  Columns2,
  Columns3,
  Copy,
  CreditCard,
  ExternalLink,
  FileCode2,
  FilePlus2,
  Globe,
  GraduationCap,
  Heading as HeadingIcon,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Link2,
  Loader2,
  MapPin,
  MessageSquare,
  MessageSquareQuote,
  Minus,
  Monitor,
  Moon,
  MousePointerClick,
  Palette,
  Plus,
  Redo2,
  Rocket,
  Rows2,
  Save,
  Smartphone,
  Sparkles,
  Square,
  Sun,
  Tablet,
  Trash2,
  Type,
  Undo2,
  Video,
  CalendarCheck,
  BadgeDollarSign,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import {
  buildDefaultLayoutTree,
  cloneSubtreeInTree,
  deleteNodeFromTree,
  findParentContainerId,
  getLayoutTreeForCustomPage,
  insertNodeIntoTree,
  moveNodeInTree,
  nextTreeNodeId,
  resolveStorefrontHref,
  type ContainerNode,
  type ContainerSettings,
  type ElementorNode,
  type ElementorWidgetType,
  type LayoutTree,
  type WidgetNode,
  type WidgetSettings,
} from "@/lib/constants/elementor-tree";
import { WEBSITE_TEMPLATES, type WebsiteTemplatePreset } from "@/lib/constants/website-templates";
import { MediaUploader } from "@/components/media/media-uploader";
import {
  StorefrontRenderer,
  type NavbarConfig,
  type StorefrontCourseItem,
  type StorefrontServiceItem,
} from "@/components/site/storefront-renderer";
import { ColorPickerField } from "@/components/website-builder/color-picker-field";
import { SortableLinkList } from "@/components/website-builder/sortable-link-list";
import { CustomDomainsPanel } from "@/components/website-builder/custom-domains-panel";
import { WebsiteReviewsPanel } from "@/components/website-builder/website-reviews-panel";
import { WebsitePaymentsPanel } from "@/components/website-builder/website-payments-panel";
import { AiWebsiteBuilderDialog } from "@/components/website-builder/ai-website-builder-dialog";
import { WebsiteHtmlDialog } from "@/components/website-builder/website-html-dialog";
import { HtmlCodeEditor } from "@/components/website-builder/html-code-editor";
import {
  SOCIAL_PLATFORM_OPTIONS,
  SocialBrandIcon,
  type SocialPlatformId,
} from "@/components/site/social-brand-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAlertDialog } from "@/components/ui/confirm-alert-dialog";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

interface WebsiteDoc {
  id: string;
  slug: string;
  templateId: string;
  status: "DRAFT" | "PUBLISHED";
  theme: { primaryColor: string; mode: "light" | "dark"; fontStyle: "modern" | "editorial" | "minimal" };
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
    hero: { headline: string; subheadline: string; ctaText: string; heroImageUrl?: string };
    about: { title: string; body: string };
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
      socialLinks?: Array<{ id: string; platform: SocialPlatformId; url: string }>;
    };
    layoutTree?: LayoutTree;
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
  seo: { title: string; description: string; keywords: string[] };
}

interface CustomPageDoc {
  id: string;
  title: string;
  slug: string;
  isPublished: boolean;
  pageMode?: "BLOCKS" | "CUSTOM_HTML";
  customHtml?: string;
  blocks: Array<{
    type: "heading" | "text" | "image" | "cta" | "contact" | "spacer" | "html";
    heading?: string;
    body?: string;
    data?: Record<string, unknown>;
  }>;
}

const DEFAULT_NAVBAR: NavbarConfig = {
  showLogo: true,
  showTagline: true,
  sticky: true,
  showThemeToggle: true,
  showWhatsappCta: true,
  ctaLabel: "Book Now",
  links: [
    { id: "nav-catalog", label: "Catalog", href: "#services" },
    { id: "nav-about", label: "About", href: "#about" },
    { id: "nav-reviews", label: "Reviews", href: "#reviews" },
    { id: "nav-faqs", label: "FAQs", href: "#faqs" },
    { id: "nav-contact", label: "Contact", href: "#contact" },
  ],
};

interface PaletteTileDef {
  key: string;
  label: string;
  hint: string;
  group: "layout" | "basic" | "business";
  icon: ComponentType<{ className?: string }>;
}

const PALETTE_TILES: PaletteTileDef[] = [
  // Layout Containers
  { key: "layout:flex-row", label: "Flex Row", hint: "Horizontal flex box", group: "layout", icon: Columns2 },
  { key: "layout:flex-col", label: "Flex Column", hint: "Vertical stack box", group: "layout", icon: Rows2 },
  { key: "layout:grid-2", label: "2-Col Grid", hint: "2 drop columns", group: "layout", icon: Columns2 },
  { key: "layout:grid-3", label: "3-Col Grid", hint: "3 drop columns", group: "layout", icon: Columns3 },
  // Basic Atomic Widgets
  { key: "widget:heading", label: "Heading", hint: "Title & subtitle", group: "basic", icon: HeadingIcon },
  { key: "widget:text", label: "Text Editor", hint: "Rich body copy", group: "basic", icon: Type },
  { key: "widget:image", label: "Image", hint: "Unsplash / ImageKit", group: "basic", icon: ImageIcon },
  { key: "widget:button", label: "Button", hint: "Action CTA button", group: "basic", icon: Square },
  { key: "widget:cta", label: "CTA Banner", hint: "Full accent banner", group: "basic", icon: Sparkles },
  { key: "widget:video", label: "Video Embed", hint: "YouTube / MP4 embed", group: "basic", icon: Video },
  { key: "widget:divider", label: "Divider", hint: "Hairline separator", group: "basic", icon: Minus },
  { key: "widget:spacer", label: "Spacer", hint: "Vertical spacing", group: "basic", icon: Rows2 },
  { key: "widget:html", label: "Custom HTML", hint: "Starter+ HTML/CSS", group: "basic", icon: Code2 },
  // Dynamic Business Sections
  { key: "widget:hero", label: "Hero Section", hint: "Banner + media", group: "business", icon: LayoutTemplate },
  { key: "widget:services", label: "Programs Grid", hint: "Catalog & plans", group: "business", icon: LayoutGrid },
  { key: "widget:courses", label: "Courses (LMS)", hint: "LMS courses & sign-up", group: "business", icon: GraduationCap },
  { key: "widget:pricing", label: "Pricing Table", hint: "Plans & tiers", group: "business", icon: BadgeDollarSign },
  { key: "widget:booking", label: "Booking Block", hint: "Appointment CTA", group: "business", icon: CalendarCheck },
  { key: "widget:payment", label: "Payment Box", hint: "UPI / QR / Razorpay", group: "business", icon: CreditCard },
  { key: "widget:gallery", label: "Photo Gallery", hint: "Showcase photos", group: "business", icon: ImageIcon },
  { key: "widget:testimonials", label: "Reviews", hint: "Client testimonials", group: "business", icon: MessageSquareQuote },
  { key: "widget:faqs", label: "FAQ Accordion", hint: "Expandable Q&A", group: "business", icon: HelpCircle },
  { key: "widget:contact", label: "Map & Contact", hint: "Map + CRM form", group: "business", icon: MapPin },
];

const elementorCollision: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) return pointerCollisions;
  return rectIntersection(args);
};

function DraggablePaletteTile({
  tile,
  onClickInsert,
}: {
  tile: PaletteTileDef;
  onClickInsert: () => void;
}) {
  const Icon = tile.icon;
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${tile.key}`,
    data: { kind: "palette", paletteKey: tile.key, label: tile.label },
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onClickInsert}
      title="Drag onto any canvas slot or click to insert after selected layer"
      className={`group flex cursor-grab flex-col items-center justify-center gap-1 rounded-xl border border-border/70 bg-card p-2.5 text-center transition hover:border-blue-500/60 hover:bg-blue-500/5 active:cursor-grabbing ${
        isDragging ? "opacity-40 ring-2 ring-blue-500" : ""
      }`}
    >
      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary transition group-hover:bg-blue-600 group-hover:text-white">
        <Icon className="h-3.5 w-3.5" />
      </div>
      <span className="text-[11px] font-semibold leading-tight">{tile.label}</span>
      <span className="text-[9px] text-muted-foreground">{tile.hint}</span>
    </div>
  );
}

function createNodeFromPaletteKey(
  paletteKey: string
): { rootNode: ElementorNode; extraSubNodes: Record<string, ElementorNode> } {
  const extraSubNodes: Record<string, ElementorNode> = {};

  if (paletteKey === "layout:flex-row" || paletteKey === "layout:flex-col") {
    const isRow = paletteKey === "layout:flex-row";
    const cId = nextTreeNodeId("flex");
    const rootNode: ContainerNode = {
      id: cId,
      kind: "container",
      label: isRow ? "Flex Row" : "Flex Column",
      settings: {
        display: "flex",
        flexDirection: isRow ? "row" : "column",
        gridColumns: 1,
        gap: "md",
        padding: "md",
        justifyContent: "start",
        alignItems: "stretch",
        wrap: true,
        border: true,
        borderRadius: "2xl",
      },
      children: [],
    };
    return { rootNode, extraSubNodes };
  }

  if (paletteKey === "layout:grid-2" || paletteKey === "layout:grid-3") {
    const cols = paletteKey === "layout:grid-3" ? 3 : 2;
    const gId = nextTreeNodeId("grid");
    const childIds: string[] = [];

    for (let i = 1; i <= cols; i++) {
      const colId = nextTreeNodeId("col");
      extraSubNodes[colId] = {
        id: colId,
        kind: "container",
        label: `Column ${i}`,
        settings: {
          display: "flex",
          flexDirection: "column",
          gridColumns: 1,
          gap: "sm",
          padding: "sm",
          justifyContent: "start",
          alignItems: "stretch",
          wrap: false,
          border: true,
          borderRadius: "xl",
        },
        children: [],
      };
      childIds.push(colId);
    }

    const rootNode: ContainerNode = {
      id: gId,
      kind: "container",
      label: `${cols}-Col Grid`,
      settings: {
        display: "grid",
        flexDirection: "column",
        gridColumns: cols as 2 | 3,
        gap: "md",
        padding: "sm",
        justifyContent: "start",
        alignItems: "stretch",
        wrap: false,
        borderRadius: "2xl",
      },
      children: childIds,
    };
    return { rootNode, extraSubNodes };
  }

  const wType = paletteKey.replace("widget:", "") as ElementorWidgetType;
  const wId = nextTreeNodeId(wType);
  const labelMap: Record<ElementorWidgetType, string> = {
    heading: "Heading",
    text: "Text Block",
    image: "Image",
    button: "Button",
    cta: "CTA Banner",
    divider: "Divider",
    spacer: "Spacer",
    hero: "Hero Banner",
    about: "About Business",
    services: "Programs & Services Grid",
    courses: "Courses Catalog (LMS)",
    gallery: "Photo Gallery",
    testimonials: "Client Reviews",
    faqs: "FAQs Accordion",
    contact: "Map & Contact Form",
    video: "Video Embed",
    pricing: "Pricing Table",
    booking: "Booking Section",
    payment: "Payment Section",
    social: "Social Links",
    navbar: "Navigation Bar",
    footer: "Footer",
    html: "Custom HTML",
  };

  const defaults: Partial<Record<ElementorWidgetType, WidgetSettings>> = {
    heading: { heading: "New Section Heading", subheadline: "Add supporting context", fontSize: "xl", padding: "sm" },
    text: { heading: "Highlight Block", body: "Write clear copy directly inside any flexbox or grid column.", padding: "sm" },
    image: {
      heading: "Featured Visual",
      imageUrl: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1000&q=80",
      borderRadius: "xl",
    },
    button: { buttonText: "Book Now", buttonHref: "#contact", align: "left", padding: "sm" },
    cta: {
      heading: "Start your transformation today",
      body: "Pick a flexible monthly subscription or single pass.",
      buttonText: "Enroll Now",
      buttonHref: "#contact",
      padding: "lg",
      borderRadius: "2xl",
    },
    spacer: { height: 32 },
    video: { heading: "Watch Overview", videoUrl: "" },
    pricing: { heading: "Choose Your Plan" },
    courses: {
      heading: "Featured Courses & Cohorts",
      subheadline: "Learn step-by-step with video modules, downloadable resources, and Startify student access.",
    },
    booking: { heading: "Book an Appointment", buttonText: "Schedule Now", buttonHref: "#services" },
    payment: { heading: "Pay Online", paymentAmount: 499, paymentDescription: "Pay securely via UPI, QR Code, or Razorpay." },
    social: { socialLinks: [{ platform: "Instagram", url: "https://instagram.com" }, { platform: "YouTube", url: "https://youtube.com" }] },
    html: {
      heading: "Custom HTML Block",
      body: '<section style="padding: 24px; border-radius: 16px; border: 1px solid #e2e8f0;">\n  <h3>Custom HTML Section</h3>\n  <p>Edit raw HTML and inline styles in the Inspect panel.</p>\n</section>',
    },
  };

  const rootNode: WidgetNode = {
    id: wId,
    kind: "widget",
    widgetType: wType,
    label: labelMap[wType] ?? wType,
    settings: defaults[wType] ?? {},
  };

  return { rootNode, extraSubNodes };
}

let customBlkSeq = 0;
function nextCustomPageBlockId(): string {
  customBlkSeq += 1;
  return `pgblk-${customBlkSeq}`;
}

export default function WebsiteBuilderPage() {
  const routeParams = useParams<{ uid: string }>();
  const uid = routeParams?.uid ?? "";

  const [site, setSite] = useState<WebsiteDoc | null>(null);
  const [customPages, setCustomPages] = useState<CustomPageDoc[]>([]);
  const [activePageId, setActivePageId] = useState<string>("HOME");
  const [businessMeta, setBusinessMeta] = useState<{ industry: string; currency: string }>({
    industry: "SALON",
    currency: "INR",
  });
  const [services, setServices] = useState<StorefrontServiceItem[]>([]);
  const [courses, setCourses] = useState<StorefrontCourseItem[]>([]);
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [activeTab, setActiveTab] = useState<"elements" | "layers" | "inspect" | "templates" | "theme">("elements");
  const [selectedBlock, setSelectedBlock] = useState<string>("root");
  const [activeDragLabel, setActiveDragLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [newPageOpen, setNewPageOpen] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");
  const [newPageMode, setNewPageMode] = useState<"BLOCKS" | "CUSTOM_HTML">("BLOCKS");
  const [newPageHtml, setNewPageHtml] = useState("");
  const [linkPageInNavbar, setLinkPageInNavbar] = useState(true);

  const [siteEntitlements, setSiteEntitlements] = useState<{
    planId: string;
    customHtmlEnabled: boolean;
    aiEnabled: boolean;
  }>({ planId: "FREE", customHtmlEnabled: false, aiEnabled: false });

  const [domainsOpen, setDomainsOpen] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [paymentsOpen, setPaymentsOpen] = useState(false);
  const [aiBuilderOpen, setAiBuilderOpen] = useState(false);
  const [htmlDialogOpen, setHtmlDialogOpen] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<"saved" | "saving" | "unsaved">("saved");
  const [deletePageTarget, setDeletePageTarget] = useState<CustomPageDoc | null>(null);
  const [deletingPage, setDeletingPage] = useState(false);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const undoStackRef = useRef<LayoutTree[]>([]);
  const redoStackRef = useRef<LayoutTree[]>([]);
  const hasHydratedRef = useRef(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const loadWebsite = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const [siteRes, pagesRes, svcRes, coursesRes, bizRes] = await Promise.all([
        apiFetch<{
          website: WebsiteDoc;
          entitlements?: { planId: string; customHtmlEnabled: boolean; aiEnabled: boolean };
        }>("/api/website"),
        apiFetch<{ pages: CustomPageDoc[] }>("/api/website/pages"),
        apiFetch<{ items: StorefrontServiceItem[] }>("/api/services"),
        apiFetch<{ courses: Array<StorefrontCourseItem & { status?: string }> }>("/api/lms/courses").catch(
          () => ({ courses: [] })
        ),
        apiFetch<{ business: { industry: string; currency: string } }>("/api/business"),
      ]);
      const w = siteRes.website;
      if (!w.sections.navbar) w.sections.navbar = DEFAULT_NAVBAR;
      w.sections.navbar = {
        ...w.sections.navbar,
        links: (w.sections.navbar.links ?? DEFAULT_NAVBAR.links).map((lnk) => ({
          ...lnk,
          href: resolveStorefrontHref(lnk.href, w.slug),
        })),
      };
      if (w.sections.footer?.links) {
        w.sections.footer = {
          ...w.sections.footer,
          links: w.sections.footer.links.map((lnk) => ({
            ...lnk,
            href: resolveStorefrontHref(lnk.href, w.slug),
          })),
        };
      }
      if (!w.sections.layoutTree || !w.sections.layoutTree.rootId || !w.sections.layoutTree.nodes) {
        w.sections.layoutTree = buildDefaultLayoutTree(w.sections);
      }

      setSite(w);
      if (siteRes.entitlements) {
        setSiteEntitlements(siteRes.entitlements);
      }
      setCustomPages(pagesRes.pages);
      setServices(svcRes.items);
      setCourses((coursesRes.courses ?? []).filter((c) => !c.status || c.status === "PUBLISHED"));
      setBusinessMeta({
        industry: bizRes.business?.industry ?? "SALON",
        currency: bizRes.business?.currency ?? "INR",
      });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load website");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadWebsite();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadWebsite]);

  const activeCustomPage =
    activePageId === "HOME"
      ? null
      : customPages.find((p) => p.id === activePageId) ?? null;

  const getTree = useCallback((): LayoutTree => {
    if (activeCustomPage) {
      return getLayoutTreeForCustomPage(activeCustomPage);
    }
    if (site?.sections.layoutTree?.rootId && site.sections.layoutTree.nodes) {
      return site.sections.layoutTree;
    }
    return buildDefaultLayoutTree(site?.sections);
  }, [activeCustomPage, site]);

  const applyTreeWithoutHistory = useCallback(
    (nextTree: LayoutTree) => {
      if (!site) return;
      setAutosaveStatus("unsaved");
      if (activeCustomPage) {
        setCustomPages((prev) =>
          prev.map((p) =>
            p.id === activeCustomPage.id
              ? {
                  ...p,
                  blocks: [
                    {
                      type: "heading",
                      heading: p.title,
                      data: { blockId: "tree-root", layoutTree: nextTree },
                    },
                  ],
                }
              : p
          )
        );
        return;
      }
      setSite((prev) =>
        prev
          ? {
              ...prev,
              sections: {
                ...prev.sections,
                layoutTree: nextTree,
              },
            }
          : prev
      );
    },
    [activeCustomPage, site]
  );

  function updateTree(nextTree: LayoutTree) {
    if (!site) return;
    const currentTree = getTree();
    undoStackRef.current = [...undoStackRef.current.slice(-39), currentTree];
    redoStackRef.current = [];
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(false);
    applyTreeWithoutHistory(nextTree);
  }

  const handleUndo = useCallback(() => {
    const prevTree = undoStackRef.current.pop();
    if (!prevTree) return;
    redoStackRef.current = [getTree(), ...redoStackRef.current.slice(0, 39)];
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
    applyTreeWithoutHistory(prevTree);
  }, [applyTreeWithoutHistory, getTree]);

  const handleRedo = useCallback(() => {
    const nextTree = redoStackRef.current.shift();
    if (!nextTree) return;
    undoStackRef.current = [...undoStackRef.current.slice(-39), getTree()];
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
    applyTreeWithoutHistory(nextTree);
  }, [applyTreeWithoutHistory, getTree]);

  const handleInlineUpdateWidget = useCallback(
    (nodeId: string, patch: Partial<WidgetSettings>) => {
      const tree = getTree();
      const target = tree.nodes[nodeId];
      if (!target || target.kind !== "widget") return;
      const nextTree: LayoutTree = {
        ...tree,
        nodes: {
          ...tree.nodes,
          [nodeId]: {
            ...target,
            settings: { ...target.settings, ...patch },
          },
        },
      };
      undoStackRef.current = [...undoStackRef.current.slice(-39), tree];
      redoStackRef.current = [];
      setCanUndo(undoStackRef.current.length > 0);
      setCanRedo(false);
      applyTreeWithoutHistory(nextTree);
    },
    [applyTreeWithoutHistory, getTree]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || el?.isContentEditable) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  useEffect(() => {
    if (!site) return;
    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true;
      return;
    }
    if (autosaveStatus !== "unsaved") return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(async () => {
      setAutosaveStatus("saving");
      try {
        await apiFetch("/api/website", {
          method: "PATCH",
          body: JSON.stringify({
            slug: site.slug,
            templateId: site.templateId,
            theme: site.theme,
            branding: site.branding,
            sections: site.sections,
            seo: site.seo,
          }),
        });
        if (activeCustomPage) {
          const isCustomHtml = activeCustomPage.pageMode === "CUSTOM_HTML";
          const pageTree = getLayoutTreeForCustomPage(activeCustomPage);
          await apiFetch(`/api/website/pages/${activeCustomPage.id}`, {
            method: "PATCH",
            body: JSON.stringify({
              title: activeCustomPage.title,
              slug: activeCustomPage.slug,
              isPublished: activeCustomPage.isPublished,
              pageMode: isCustomHtml ? "CUSTOM_HTML" : "BLOCKS",
              ...(isCustomHtml ? { customHtml: activeCustomPage.customHtml ?? "" } : {}),
              blocks: isCustomHtml
                ? []
                : [
                    {
                      id: "tree-root",
                      type: "heading",
                      heading: activeCustomPage.title,
                      data: { blockId: "tree-root", layoutTree: pageTree },
                    },
                  ],
            }),
          });
        }
        setAutosaveStatus("saved");
      } catch {
        setAutosaveStatus("unsaved");
      }
    }, 1500);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [site, customPages, activeCustomPage, autosaveStatus]);

  function handleCanvasSelectBlock(blockId: string) {
    setSelectedBlock(blockId);
    setActiveTab("inspect");
  }

  function handleMoveLayer(nodeId: string, direction: "up" | "down") {
    const tree = getTree();
    const parentId = findParentContainerId(tree, nodeId);
    if (!parentId) return;
    const parent = tree.nodes[parentId] as ContainerNode;
    const idx = parent.children.indexOf(nodeId);
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= parent.children.length) return;
    updateTree(moveNodeInTree(tree, nodeId, parentId, targetIdx));
  }

  function handleDuplicateLayer(nodeId: string) {
    const tree = getTree();
    const { tree: nextTree, newId } = cloneSubtreeInTree(tree, nodeId);
    updateTree(nextTree);
    setSelectedBlock(newId);
  }

  function handleDeleteLayer(nodeId: string) {
    if (nodeId === "root") return;
    const tree = getTree();
    const parentId = findParentContainerId(tree, nodeId);
    updateTree(deleteNodeFromTree(tree, nodeId));
    setSelectedBlock(parentId ?? "root");
  }

  function insertPaletteItemAt(
    paletteKey: string,
    targetContainerId: string,
    insertIndex?: number
  ) {
    if (!site) return;
    if (paletteKey === "widget:html" && !siteEntitlements.customHtmlEnabled) {
      toast.error("Custom HTML widgets are available on the Starter plan and above.");
      return;
    }
    try {
      const tree = getTree();
      const { rootNode, extraSubNodes } = createNodeFromPaletteKey(paletteKey);
      const nextTree = insertNodeIntoTree(tree, rootNode, targetContainerId, insertIndex, extraSubNodes);
      updateTree(nextTree);
      setSelectedBlock(rootNode.id);
      setActiveTab("inspect");
    } catch {
      toast.error("Could not place element here");
    }
  }

  function handleClickInsertPaletteTile(paletteKey: string) {
    const tree = getTree();
    const current = tree.nodes[selectedBlock];

    // Context-aware smart insertion:
    // If a container is selected, insert INSIDE that container;
    // If a widget is selected, insert RIGHT AFTER that widget inside its parent container!
    if (current?.kind === "container") {
      insertPaletteItemAt(paletteKey, current.id, current.children.length);
      return;
    }
    const parentId = findParentContainerId(tree, selectedBlock);
    if (parentId) {
      const parent = tree.nodes[parentId] as ContainerNode;
      const idx = parent.children.indexOf(selectedBlock);
      insertPaletteItemAt(paletteKey, parentId, idx + 1);
      return;
    }
    insertPaletteItemAt(paletteKey, tree.rootId);
  }

  function handleDndStart(event: DragStartEvent) {
    const data = event.active.data.current as { kind?: string; label?: string; nodeId?: string } | undefined;
    if (data?.kind === "palette") {
      setActiveDragLabel(data.label ?? "Widget");
    } else if (data?.kind === "node" && data.nodeId) {
      const node = getTree().nodes[data.nodeId];
      setActiveDragLabel(node?.label ?? "Layer");
    }
  }

  function handleDndEnd(event: DragEndEvent) {
    setActiveDragLabel(null);
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current as
      | { kind?: string; paletteKey?: string; nodeId?: string }
      | undefined;
    const overData = over.data.current as
      | { kind?: string; containerId?: string; index?: number; nodeId?: string }
      | undefined;

    if (!overData) return;

    // Dropping a Button widget onto the Header adds a custom header button
    if (overData.kind === "navbar" && activeData?.kind === "palette" && activeData.paletteKey === "widget:button") {
      const currentButtons = navbar.buttons
        ? navbar.buttons
        : navbar.showCta !== false && navbar.ctaLabel?.trim()
          ? [{ id: "cta-primary", label: navbar.ctaLabel, href: navbar.ctaHref || "#contact", variant: "solid" as const }]
          : [];
      updateNavbar({
        showCta: true,
        buttons: [
          ...currentButtons,
          {
            id: `hdr-${currentButtons.length + 1}-${Date.now().toString(36)}`,
            label: currentButtons.length === 0 ? "Book Now" : "New Button",
            href: "#contact",
            variant: currentButtons.length % 2 === 1 ? "outline" : "solid",
          },
        ],
      });
      setSelectedBlock("navbar");
      toast.success("Added button to header");
      return;
    }

    // Dropping onto a Widget (e.g. dropping Button onto Hero or Button to place side-by-side)
    if (overData.kind === "widget" && overData.nodeId && activeData?.kind === "palette" && activeData.paletteKey) {
      const tree = getTree();
      const targetNode = tree.nodes[overData.nodeId];
      if (
        targetNode?.kind === "widget" &&
        activeData.paletteKey === "widget:button" &&
        (targetNode.widgetType === "button" || targetNode.widgetType === "hero")
      ) {
        const existing = targetNode.settings.buttons
          ? targetNode.settings.buttons
          : targetNode.widgetType === "hero"
            ? [
                {
                  id: "hero-primary",
                  text: targetNode.settings.buttonText || site?.sections.hero.ctaText || "Book Session",
                  href: targetNode.settings.buttonHref || "#contact",
                  variant: "solid" as const,
                },
                ...(site?.sections.showServices
                  ? [{ id: "hero-secondary", text: "Explore Services", href: "#services", variant: "outline" as const }]
                  : []),
              ]
            : [
                {
                  id: "btn-1",
                  text: targetNode.settings.buttonText || "Get Started",
                  href: targetNode.settings.buttonHref || "#contact",
                  variant: targetNode.settings.buttonVariant || ("solid" as const),
                  fullWidth: targetNode.settings.buttonWidth === "full",
                },
              ];

        handleInlineUpdateWidget(targetNode.id, {
          buttons: [
            ...existing,
            {
              id: `btn-${existing.length + 1}-${Date.now().toString(36)}`,
              text: `Button ${existing.length + 1}`,
              href: "#contact",
              variant: existing.length % 2 === 1 ? "outline" : "solid",
              fullWidth: false,
            },
          ],
        });
        setSelectedBlock(targetNode.id);
        toast.success("Added button side-by-side");
        return;
      }

      const parentId = findParentContainerId(tree, overData.nodeId);
      if (parentId) {
        const parent = tree.nodes[parentId] as ContainerNode;
        const idx = parent.children.indexOf(overData.nodeId);
        insertPaletteItemAt(activeData.paletteKey, parentId, idx + 1);
      }
      return;
    }

    if (overData.kind !== "slot" || !overData.containerId) {
      return;
    }

    if (activeData?.kind === "palette" && activeData.paletteKey) {
      insertPaletteItemAt(activeData.paletteKey, overData.containerId, overData.index);
      return;
    }

    if (activeData?.kind === "node" && activeData.nodeId) {
      const tree = getTree();
      const targetIndex = overData.index ?? 0;
      const sourceParentId = findParentContainerId(tree, activeData.nodeId);
      let adjustedIdx = targetIndex;
      if (sourceParentId === overData.containerId) {
        const parent = tree.nodes[sourceParentId] as ContainerNode;
        const oldIdx = parent.children.indexOf(activeData.nodeId);
        if (oldIdx !== -1 && oldIdx < targetIndex) {
          adjustedIdx = targetIndex - 1;
        }
      }
      updateTree(moveNodeInTree(tree, activeData.nodeId, overData.containerId, adjustedIdx));
      setSelectedBlock(activeData.nodeId);
    }
  }

  async function handleApplyTemplate(tpl: WebsiteTemplatePreset) {
    if (!site) return;
    setSaving(true);
    try {
      const res = await apiFetch<{
        website: WebsiteDoc;
        pages: CustomPageDoc[];
        services?: StorefrontServiceItem[];
        courses?: StorefrontCourseItem[];
      }>("/api/website/apply-template", {
        method: "POST",
        body: JSON.stringify({ templateId: tpl.id }),
      });

      const applied = res.website;
      if (!applied.sections.layoutTree || !applied.sections.layoutTree.rootId) {
        applied.sections.layoutTree = buildDefaultLayoutTree(applied.sections);
      }

      setSite(applied);
      setCustomPages(res.pages ?? []);
      if (res.services) {
        setServices(res.services);
      }
      if (res.courses) {
        setCourses(res.courses);
      }
      setActivePageId("HOME");
      setActiveTab("layers");
      setSelectedBlock("widget-hero");
      setAutosaveStatus("saved");
      toast.success(
        tpl.sampleCourses?.length
          ? `Applied "${tpl.name}" with About/Terms/Privacy pages & ${tpl.sampleCourses.length} LMS sample courses!`
          : `Applied "${tpl.name}" template with standardized About/Terms/Privacy pages!`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to apply template");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAll(e?: React.FormEvent) {
    e?.preventDefault();
    if (!site) return;
    setSaving(true);
    try {
      const siteRes = await apiFetch<{ website: WebsiteDoc }>("/api/website", {
        method: "PATCH",
        body: JSON.stringify({
          slug: site.slug,
          templateId: site.templateId,
          theme: site.theme,
          branding: site.branding,
          sections: site.sections,
          seo: site.seo,
        }),
      });
      setSite(siteRes.website);

      if (activeCustomPage) {
        const isCustomHtml = activeCustomPage.pageMode === "CUSTOM_HTML";
        const pageTree = getLayoutTreeForCustomPage(activeCustomPage);
        const pageRes = await apiFetch<{ page: CustomPageDoc }>(`/api/website/pages/${activeCustomPage.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: activeCustomPage.title,
            slug: activeCustomPage.slug,
            isPublished: activeCustomPage.isPublished,
            pageMode: isCustomHtml ? "CUSTOM_HTML" : "BLOCKS",
            ...(isCustomHtml ? { customHtml: activeCustomPage.customHtml ?? "" } : {}),
            blocks: isCustomHtml
              ? []
              : [
                  {
                    id: "tree-root",
                    type: "heading",
                    heading: activeCustomPage.title,
                    data: { blockId: "tree-root", layoutTree: pageTree },
                  },
                ],
          }),
        });
        setCustomPages((prev) => prev.map((p) => (p.id === pageRes.page.id ? pageRes.page : p)));
        setAutosaveStatus("saved");
        toast.success(`Saved website & page "${pageRes.page.title}"`);
      } else {
        setAutosaveStatus("saved");
        toast.success("Website layout & changes saved");
      }
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateNewPage(e: React.FormEvent) {
    e.preventDefault();
    if (!site) return;
    const cleanSlug = (newPageSlug || newPageTitle)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    if (!cleanSlug) {
      toast.error("Please enter a valid page title and slug");
      return;
    }
    setSaving(true);
    try {
      const isCustomHtml = newPageMode === "CUSTOM_HTML";
      if (isCustomHtml && !siteEntitlements.customHtmlEnabled) {
        toast.error("Custom HTML pages require Starter Plan or above.");
        setSaving(false);
        return;
      }

      const created = await apiFetch<{ page: CustomPageDoc }>("/api/website/pages", {
        method: "POST",
        body: JSON.stringify({
          title: newPageTitle.trim(),
          slug: cleanSlug,
          isPublished: true,
          pageMode: newPageMode,
          ...(isCustomHtml
            ? {
                customHtml:
                  newPageHtml.trim() ||
                  `<section style="padding: 32px; border-radius: 16px; border: 1px solid #e2e8f0;">\n  <h1>${newPageTitle.trim()}</h1>\n  <p>Edit this custom HTML page directly in Website Studio.</p>\n</section>`,
              }
            : {}),
          blocks: isCustomHtml
            ? []
            : [
                {
                  id: nextCustomPageBlockId(),
                  type: "heading",
                  heading: newPageTitle.trim(),
                  body: `Explore ${newPageTitle.trim()} at ${site.branding.businessName}.`,
                },
              ],
        }),
      });

      setCustomPages((prev) => [...prev, created.page]);
      if (linkPageInNavbar) {
        const navbar = site.sections.navbar ?? DEFAULT_NAVBAR;
        const updatedNav: NavbarConfig = {
          ...navbar,
          links: [
            ...navbar.links,
            {
              id: nextTreeNodeId("nav"),
              label: created.page.title,
              href: `/site/${site.slug}/${created.page.slug}`,
            },
          ],
        };
        const siteRes = await apiFetch<{ website: WebsiteDoc }>("/api/website", {
          method: "PATCH",
          body: JSON.stringify({
            sections: { ...site.sections, navbar: updatedNav },
          }),
        });
        setSite(siteRes.website);
      }

      setActivePageId(created.page.id);
      setNewPageOpen(false);
      setNewPageTitle("");
      setNewPageSlug("");
      setNewPageMode("BLOCKS");
      setNewPageHtml("");
      toast.success(`Page "/site/${site.slug}/${created.page.slug}" created!`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to create page");
    } finally {
      setSaving(false);
    }
  }

  function handleDeleteCustomPage(page: CustomPageDoc) {
    setDeletePageTarget(page);
  }

  async function confirmDeleteCustomPage() {
    if (!deletePageTarget) return;
    setDeletingPage(true);
    try {
      await apiFetch(`/api/website/pages/${deletePageTarget.id}`, { method: "DELETE" });
      setCustomPages((prev) => prev.filter((p) => p.id !== deletePageTarget.id));
      if (activePageId === deletePageTarget.id) setActivePageId("HOME");
      setDeletePageTarget(null);
      toast.success("Page deleted");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Delete failed");
    } finally {
      setDeletingPage(false);
    }
  }

  async function handleTogglePublish() {
    if (!site) return;
    const nextStatus = site.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setSaving(true);
    try {
      if (nextStatus === "PUBLISHED") {
        await apiFetch("/api/website", {
          method: "PATCH",
          body: JSON.stringify({
            slug: site.slug,
            templateId: site.templateId,
            theme: site.theme,
            branding: site.branding,
            sections: site.sections,
            seo: site.seo,
          }),
        });
        if (activeCustomPage) {
          const isCustomHtml = activeCustomPage.pageMode === "CUSTOM_HTML";
          const pageTree = getLayoutTreeForCustomPage(activeCustomPage);
          await apiFetch(`/api/website/pages/${activeCustomPage.id}`, {
            method: "PATCH",
            body: JSON.stringify({
              title: activeCustomPage.title,
              slug: activeCustomPage.slug,
              isPublished: activeCustomPage.isPublished,
              pageMode: isCustomHtml ? "CUSTOM_HTML" : "BLOCKS",
              ...(isCustomHtml ? { customHtml: activeCustomPage.customHtml ?? "" } : {}),
              blocks: isCustomHtml
                ? []
                : [
                    {
                      id: "tree-root",
                      type: "heading",
                      heading: activeCustomPage.title,
                      data: { blockId: "tree-root", layoutTree: pageTree },
                    },
                  ],
            }),
          });
        }
        setAutosaveStatus("saved");
      }

      const res = await apiFetch<{ website: WebsiteDoc }>("/api/website/publish", {
        method: "POST",
        body: JSON.stringify({ status: nextStatus }),
      });
      setSite(res.website);
      toast.success(nextStatus === "PUBLISHED" ? "Website published live!" : "Website unpublished");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Publish action failed");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !site) {
    return <Skeleton className="h-[680px] w-full rounded-2xl" />;
  }

  const tree = getTree();
  const navbar = site.sections.navbar ?? DEFAULT_NAVBAR;
  const selectedNode = tree.nodes[selectedBlock];
  const previewTargetUrl = activeCustomPage
    ? `/site/${site.slug}/${activeCustomPage.slug}`
    : `/site/${site.slug}`;

  function updateNavbar(patch: Partial<NavbarConfig>) {
    if (!site) return;
    setAutosaveStatus("unsaved");
    setSite({
      ...site,
      sections: {
        ...site.sections,
        navbar: { ...navbar, ...patch },
      },
    });
  }

  function updateContainerSettings(nodeId: string, patch: Partial<ContainerSettings>) {
    const cur = tree.nodes[nodeId];
    if (!cur || cur.kind !== "container") return;
    updateTree({
      ...tree,
      nodes: {
        ...tree.nodes,
        [nodeId]: { ...cur, settings: { ...cur.settings, ...patch } },
      },
    });
  }

  function updateWidgetSettings(nodeId: string, patch: Partial<WidgetSettings>) {
    const cur = tree.nodes[nodeId];
    if (!cur || cur.kind !== "widget") return;
    updateTree({
      ...tree,
      nodes: {
        ...tree.nodes,
        [nodeId]: { ...cur, settings: { ...cur.settings, ...patch } },
      },
    });
  }

  function renderLayerNavigatorNode(nodeId: string, depth = 0) {
    const node = tree.nodes[nodeId];
    if (!node) return null;
    const isSel = selectedBlock === nodeId;
    const isContainer = node.kind === "container";

    return (
      <div key={nodeId} className="space-y-1">
        <div
          style={{ marginLeft: `${depth * 14}px` }}
          className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition ${
            isSel ? "border-blue-500 bg-blue-500/10 font-semibold" : "border-border/60 bg-card hover:bg-muted/40"
          }`}
        >
          <button
            type="button"
            onClick={() => handleCanvasSelectBlock(nodeId)}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          >
            {isContainer ? (
              <Columns2 className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
            ) : (
              <Box className="h-3.5 w-3.5 shrink-0 text-blue-500" />
            )}
            <span className="truncate">{node.label}</span>
            {isContainer && nodeId !== "root" && (
              <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[9px] uppercase text-muted-foreground">
                {(node as ContainerNode).settings.display === "grid"
                  ? `${(node as ContainerNode).settings.gridColumns}G`
                  : (node as ContainerNode).settings.flexDirection}
              </span>
            )}
          </button>

          {nodeId !== "root" && (
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => handleMoveLayer(nodeId, "up")}
                title="Move up"
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => handleMoveLayer(nodeId, "down")}
                title="Move down"
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => handleDuplicateLayer(nodeId)}
                title="Duplicate"
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Copy className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteLayer(nodeId)}
                title="Delete"
                className="rounded p-0.5 text-destructive hover:bg-rose-500/10"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {isContainer &&
          (node as ContainerNode).children.map((cid) =>
            renderLayerNavigatorNode(cid, depth + 1)
          )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-4">
        {/* Clean Elementor Top Studio Bar */}
        <div className="flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-card px-4 py-2.5 shadow-sm">
          {/* Row 1: Studio Brand, Page Selector & Primary Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <LayoutTemplate className="h-4 w-4" />
                </span>
                <h1 className="text-sm font-extrabold tracking-tight sm:text-base">Elementor Studio</h1>
                <Badge variant={site.status === "PUBLISHED" ? "default" : "secondary"} className="text-[10px]">
                  {site.status}
                </Badge>
              </div>

              <div className="hidden h-5 w-px bg-border/70 sm:block" />

              <div className="flex items-center gap-1.5">
                <Select
                  value={activePageId}
                  onValueChange={(v) => {
                    if (v) {
                      setActivePageId(v);
                      setSelectedBlock("root");
                    }
                  }}
                >
                  <SelectTrigger className="h-8 min-w-[155px] rounded-lg text-xs font-semibold">
                    <SelectValue>
                      {activeCustomPage ? activeCustomPage.title : "Home Page"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="HOME">Home Page (/site/{site.slug})</SelectItem>
                    {customPages.map((pg) => (
                      <SelectItem key={pg.id} value={pg.id}>
                        {pg.title} (/{pg.slug})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setNewPageOpen(true)}
                  className="h-8 rounded-lg px-2.5"
                >
                  <FilePlus2 className="mr-1 h-3.5 w-3.5" /> New Page
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center rounded-lg border border-border/70 bg-muted/30 p-0.5">
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  disabled={!canUndo}
                  onClick={handleUndo}
                  title="Undo (Ctrl+Z)"
                  className="h-7 w-7 rounded-md"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  disabled={!canRedo}
                  onClick={handleRedo}
                  title="Redo (Ctrl+Y)"
                  className="h-7 w-7 rounded-md"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </Button>
              </div>

              <Badge
                variant="outline"
                className="h-7 px-2.5 text-[10px] font-medium text-muted-foreground"
              >
                {autosaveStatus === "saving"
                  ? "Autosaving..."
                  : autosaveStatus === "unsaved"
                    ? "Unsaved"
                    : "Saved"}
              </Badge>

              <div className="hidden items-center rounded-lg border border-border/70 bg-muted/30 p-0.5 md:inline-flex">
                <Button
                  type="button"
                  size="icon-xs"
                  variant={viewport === "desktop" ? "default" : "ghost"}
                  onClick={() => setViewport("desktop")}
                  title="Desktop preview"
                  className="h-7 w-7 rounded-md"
                >
                  <Monitor className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon-xs"
                  variant={viewport === "tablet" ? "default" : "ghost"}
                  onClick={() => setViewport("tablet")}
                  title="Tablet preview"
                  className="h-7 w-7 rounded-md"
                >
                  <Tablet className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon-xs"
                  variant={viewport === "mobile" ? "default" : "ghost"}
                  onClick={() => setViewport("mobile")}
                  title="Mobile preview"
                  className="h-7 w-7 rounded-md"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </Button>
              </div>

              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                onClick={() =>
                  setSite({
                    ...site,
                    theme: { ...site.theme, mode: site.theme.mode === "dark" ? "light" : "dark" },
                  })
                }
                title="Toggle preview light/dark mode"
                className="h-8 w-8 rounded-lg"
              >
                {site.theme.mode === "dark" ? (
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </Button>

              <a
                href={previewTargetUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center rounded-lg border border-border px-2.5 text-xs font-medium hover:bg-muted"
              >
                <ExternalLink className="mr-1 h-3.5 w-3.5" /> Open
              </a>
              <Button type="button" onClick={() => void handleSaveAll()} size="sm" variant="outline" disabled={saving} className="h-8 rounded-lg">
                {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
                Save
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleTogglePublish}
                disabled={saving}
                className="h-8 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 text-white"
              >
                <Rocket className="mr-1.5 h-3.5 w-3.5" />
                {site.status === "PUBLISHED" ? "Unpublish" : "Publish"}
              </Button>
            </div>
          </div>

          {/* Row 2: Studio Tools Bar (Domains, Reviews, Payments, AI, Shortcuts) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                variant={activeTab === "layers" ? "default" : "ghost"}
                onClick={() => setActiveTab("layers")}
                className="h-7 rounded-md px-2.5 text-xs"
              >
                <Layers className="mr-1 h-3.5 w-3.5" /> Layers
              </Button>
              <Button
                type="button"
                size="xs"
                variant={activeTab === "templates" ? "default" : "ghost"}
                onClick={() => setActiveTab("templates")}
                className="h-7 rounded-md px-2.5 text-xs"
              >
                <LayoutTemplate className="mr-1 h-3.5 w-3.5" /> Templates
              </Button>
              <div className="mx-1 hidden h-4 w-px bg-border/70 sm:block" />
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setDomainsOpen(true)}
                className="h-7 rounded-md px-2.5 text-xs"
              >
                <Globe className="mr-1 h-3.5 w-3.5 text-blue-500" /> Custom Domains
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setReviewsOpen(true)}
                className="h-7 rounded-md px-2.5 text-xs"
              >
                <MessageSquare className="mr-1 h-3.5 w-3.5 text-amber-500" /> Website Reviews
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setPaymentsOpen(true)}
                className="h-7 rounded-md px-2.5 text-xs"
              >
                <CreditCard className="mr-1 h-3.5 w-3.5 text-emerald-500" /> UPI & Payments
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setAiBuilderOpen(true)}
                className="h-7 rounded-md border-primary/40 bg-primary/5 px-2.5 text-xs font-semibold text-primary hover:bg-primary/10"
              >
                <Sparkles className="mr-1 h-3.5 w-3.5" /> AI Studio
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setHtmlDialogOpen(true)}
                className="h-7 rounded-md px-2.5 text-xs font-medium"
              >
                <FileCode2 className="mr-1 h-3.5 w-3.5 text-indigo-500" /> HTML Import / Export
              </Button>
            </div>
            <p className="hidden text-[11px] text-muted-foreground lg:block">
              Click any heading, paragraph, or button on the canvas to edit inline
            </p>
          </div>
        </div>

        {/* Unified DndContext wrapping BOTH Left Draggable Palette and Right Canvas Containers */}
        <DndContext
          sensors={sensors}
          collisionDetection={elementorCollision}
          measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
          onDragStart={handleDndStart}
          onDragEnd={handleDndEnd}
        >
          <div className="grid gap-5 xl:grid-cols-[415px_1fr] xl:items-start">
            {/* Left Elementor Dock */}
            <Card className="border-border/70 p-4">
              {activeCustomPage?.pageMode === "CUSTOM_HTML" ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <Badge variant="outline" className="mb-1 text-[10px] text-indigo-600">
                        Custom HTML Page
                      </Badge>
                      <h2 className="text-sm font-bold">{activeCustomPage.title}</h2>
                      <p className="text-[11px] text-muted-foreground">/site/{site.slug}/{activeCustomPage.slug}</p>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => handleDeleteCustomPage(activeCustomPage)}
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Page Title</Label>
                    <Input
                      value={activeCustomPage.title}
                      onChange={(e) => {
                        setAutosaveStatus("unsaved");
                        setCustomPages((prev) =>
                          prev.map((p) => (p.id === activeCustomPage.id ? { ...p, title: e.target.value } : p))
                        );
                      }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="flex items-center gap-1.5 text-xs">
                        <Code2 className="h-3.5 w-3.5 text-indigo-500" /> HTML &amp; Scoped CSS
                      </Label>
                      <Button type="button" size="xs" variant="outline" onClick={() => setHtmlDialogOpen(true)}>
                        Import / Export
                      </Button>
                    </div>
                    <HtmlCodeEditor
                      value={activeCustomPage.customHtml ?? ""}
                      height="360px"
                      onChange={(val) => {
                        setAutosaveStatus("unsaved");
                        setCustomPages((prev) =>
                          prev.map((p) =>
                            p.id === activeCustomPage.id ? { ...p, customHtml: val } : p
                          )
                        );
                      }}
                      placeholder="<section><h1>My Custom HTML Page</h1></section>"
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Preview updates live on the right. Scripts are automatically stripped for security.
                    </p>
                  </div>
                </div>
              ) : (
              <Tabs value={activeTab} onValueChange={(v) => v && setActiveTab(v as typeof activeTab)}>
                <TabsList className="grid w-full grid-cols-5">
                  <TabsTrigger value="elements" className="text-[11px] px-1">Widgets</TabsTrigger>
                  <TabsTrigger value="layers" className="text-[11px] px-1">Layers</TabsTrigger>
                  <TabsTrigger value="inspect" className="text-[11px] px-1">Inspect</TabsTrigger>
                  <TabsTrigger value="templates" className="text-[11px] px-1">Templates</TabsTrigger>
                  <TabsTrigger value="theme" className="text-[11px] px-1">Theme</TabsTrigger>
                </TabsList>

                {/* TAB 1: DRAGGABLE ELEMENTOR WIDGETS & LAYOUT CONTAINERS */}
                <TabsContent value="elements" className="mt-4 space-y-4">
                  <p className="text-[11px] text-muted-foreground">
                    <strong>Drag & drop</strong> any Flexbox, Grid, or Widget directly onto any canvas slot — or click to insert after your selected layer.
                  </p>

                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                      Layout Containers (Flexbox & Grid)
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {PALETTE_TILES.filter((t) => t.group === "layout").map((tile) => (
                        <DraggablePaletteTile
                          key={tile.key}
                          tile={tile}
                          onClickInsert={() => handleClickInsertPaletteTile(tile.key)}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                      Basic Elements
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {PALETTE_TILES.filter((t) => t.group === "basic").map((tile) => (
                        <DraggablePaletteTile
                          key={tile.key}
                          tile={tile}
                          onClickInsert={() => handleClickInsertPaletteTile(tile.key)}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Business Modules
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {PALETTE_TILES.filter((t) => t.group === "business").map((tile) => (
                        <DraggablePaletteTile
                          key={tile.key}
                          tile={tile}
                          onClickInsert={() => handleClickInsertPaletteTile(tile.key)}
                        />
                      ))}
                    </div>
                  </div>
                </TabsContent>

                {/* TAB 2: NESTED ELEMENTOR NAVIGATOR LAYER TREE */}
                <TabsContent value="layers" className="mt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wider text-primary">
                      {activeCustomPage ? `${activeCustomPage.title} Layers` : "Layer Navigator Tree"}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCanvasSelectBlock("navbar")}
                        className="text-[11px] font-medium text-primary hover:underline"
                      >
                        Edit Navbar
                      </button>
                      {activeCustomPage && (
                        <Button
                          type="button"
                          size="xs"
                          variant="destructive"
                          onClick={() => void handleDeleteCustomPage(activeCustomPage)}
                        >
                          Delete Page
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-[62vh] space-y-1.5 overflow-y-auto pr-1">
                    {renderLayerNavigatorNode(tree.rootId, 0)}
                  </div>
                </TabsContent>

                {/* TAB 3: CONTEXT-SENSITIVE LAYER INSPECTOR */}
                <TabsContent value="inspect" className="mt-4 space-y-4">
                  {/* CONTAINER INSPECTOR (FLEXBOX / GRID) */}
                  {selectedNode?.kind === "container" && (
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold uppercase tracking-wider text-indigo-500">
                          Container Layout · {selectedNode.label}
                        </p>
                        {selectedNode.id !== "root" && (
                          <Button
                            type="button"
                            size="xs"
                            variant="destructive"
                            onClick={() => handleDeleteLayer(selectedNode.id)}
                          >
                            <Trash2 className="mr-1 h-3 w-3" /> Delete
                          </Button>
                        )}
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs">Layer Label</Label>
                        <Input
                          value={selectedNode.label}
                          onChange={(e) =>
                            updateTree({
                              ...tree,
                              nodes: {
                                ...tree.nodes,
                                [selectedNode.id]: { ...selectedNode, label: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-xs">Display System</Label>
                          <Select
                            value={selectedNode.settings?.display}
                            onValueChange={(v) =>
                              v &&
                              updateContainerSettings(selectedNode.id, {
                                display: v as "flex" | "grid",
                              })
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="flex">Flexbox</SelectItem>
                              <SelectItem value="grid">CSS Grid</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {selectedNode.settings?.display === "flex" ? (
                          <div className="space-y-1">
                            <Label className="text-xs">Flex Direction</Label>
                            <Select
                              value={selectedNode.settings?.flexDirection}
                              onValueChange={(v) =>
                                v &&
                                updateContainerSettings(selectedNode.id, {
                                  flexDirection: v as "row" | "column",
                                })
                              }
                            >
                              <SelectTrigger className="w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="row">Row (Horizontal)</SelectItem>
                                <SelectItem value="column">Column (Vertical)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <Label className="text-xs">Grid Columns</Label>
                            <Select
                              value={String(selectedNode.settings?.gridColumns)}
                              onValueChange={(v) =>
                                v &&
                                updateContainerSettings(selectedNode.id, {
                                  gridColumns: Number(v) as 1 | 2 | 3 | 4,
                                })
                              }
                            >
                              <SelectTrigger className="w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="1">1 Column</SelectItem>
                                <SelectItem value="2">2 Columns</SelectItem>
                                <SelectItem value="3">3 Columns</SelectItem>
                                <SelectItem value="4">4 Columns</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-xs">Justify Content</Label>
                          <Select
                            value={selectedNode.settings?.justifyContent}
                            onValueChange={(v) =>
                              v &&
                              updateContainerSettings(selectedNode.id, {
                                justifyContent: v as ContainerSettings["justifyContent"],
                              })
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="start">Start</SelectItem>
                              <SelectItem value="center">Center</SelectItem>
                              <SelectItem value="between">Space Between</SelectItem>
                              <SelectItem value="end">End</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">Align Items</Label>
                          <Select
                            value={selectedNode.settings?.alignItems}
                            onValueChange={(v) =>
                              v &&
                              updateContainerSettings(selectedNode.id, {
                                alignItems: v as ContainerSettings["alignItems"],
                              })
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="stretch">Stretch</SelectItem>
                              <SelectItem value="start">Top / Start</SelectItem>
                              <SelectItem value="center">Center</SelectItem>
                              <SelectItem value="end">Bottom / End</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Gap</Label>
                          <Select
                            value={selectedNode.settings?.gap}
                            onValueChange={(v) =>
                              v &&
                              updateContainerSettings(selectedNode.id, {
                                gap: v as ContainerSettings["gap"],
                              })
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              <SelectItem value="sm">Small</SelectItem>
                              <SelectItem value="md">Medium</SelectItem>
                              <SelectItem value="lg">Large</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Padding</Label>
                          <Select
                            value={selectedNode.settings?.padding}
                            onValueChange={(v) =>
                              v &&
                              updateContainerSettings(selectedNode.id, {
                                padding: v as ContainerSettings["padding"],
                              })
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              <SelectItem value="sm">Small</SelectItem>
                              <SelectItem value="md">Medium</SelectItem>
                              <SelectItem value="lg">Large</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Radius</Label>
                          <Select
                            value={selectedNode.settings?.borderRadius ?? "xl"}
                            onValueChange={(v) =>
                              v &&
                              updateContainerSettings(selectedNode.id, {
                                borderRadius: v as ContainerSettings["borderRadius"],
                              })
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Square</SelectItem>
                              <SelectItem value="md">MD</SelectItem>
                              <SelectItem value="xl">XL</SelectItem>
                              <SelectItem value="2xl">2XL</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs">Background</Label>
                            {selectedNode.settings?.bgColor && (
                              <button
                                type="button"
                                className="text-[10px] text-primary hover:underline"
                                onClick={() => updateContainerSettings(selectedNode.id, { bgColor: "" })}
                              >
                                Clear
                              </button>
                            )}
                          </div>
                          <ColorPickerField
                            value={selectedNode.settings?.bgColor || "#ffffff"}
                            onChange={(hex) =>
                              updateContainerSettings(selectedNode.id, { bgColor: hex })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs">Text Color</Label>
                            {selectedNode.settings?.textColor && (
                              <button
                                type="button"
                                className="text-[10px] text-primary hover:underline"
                                onClick={() => updateContainerSettings(selectedNode.id, { textColor: "" })}
                              >
                                Clear
                              </button>
                            )}
                          </div>
                          <ColorPickerField
                            value={selectedNode.settings?.textColor || "#0f172a"}
                            onChange={(hex) =>
                              updateContainerSettings(selectedNode.id, { textColor: hex })
                            }
                          />
                        </div>
                      </div>

                      <label className="flex items-center justify-between rounded-xl border border-border/70 p-2.5 text-xs">
                        <span>Show Container Border</span>
                        <Switch
                          checked={Boolean(selectedNode.settings?.border)}
                          onCheckedChange={(v) =>
                            updateContainerSettings(selectedNode.id, { border: v })
                          }
                        />
                      </label>
                    </div>
                  )}

                  {/* WIDGET INSPECTOR */}
                  {selectedNode?.kind === "widget" && (
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold uppercase tracking-wider text-primary">
                          Widget · {selectedNode.label}
                        </p>
                        <Button
                          type="button"
                          size="xs"
                          variant="destructive"
                          onClick={() => handleDeleteLayer(selectedNode.id)}
                        >
                          <Trash2 className="mr-1 h-3 w-3" /> Delete
                        </Button>
                      </div>

                      {selectedNode.widgetType === "hero" && (
                        <>
                          <div className="space-y-1">
                            <Label className="text-xs">Hero Headline</Label>
                            <Input
                              value={selectedNode.settings?.heading ?? site.sections.hero.headline}
                              onChange={(e) => {
                                updateWidgetSettings(selectedNode.id, { heading: e.target.value });
                                setSite({
                                  ...site,
                                  sections: {
                                    ...site.sections,
                                    hero: { ...site.sections.hero, headline: e.target.value },
                                  },
                                });
                              }}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Hero Subheadline</Label>
                            <Textarea
                              rows={3}
                              value={selectedNode.settings?.subheadline ?? site.sections.hero.subheadline}
                              onChange={(e) => {
                                updateWidgetSettings(selectedNode.id, { subheadline: e.target.value });
                                setSite({
                                  ...site,
                                  sections: {
                                    ...site.sections,
                                    hero: { ...site.sections.hero, subheadline: e.target.value },
                                  },
                                });
                              }}
                            />
                          </div>
                          {(() => {
                            const heroBtns = selectedNode.settings?.buttons ?? [
                              {
                                id: "hero-primary",
                                text: selectedNode.settings?.buttonText || site.sections.hero.ctaText,
                                href: selectedNode.settings?.buttonHref || "#contact",
                                variant: "solid" as const,
                              },
                              ...(site.sections.showServices
                                ? [
                                    {
                                      id: "hero-secondary",
                                      text: "Explore Services",
                                      href: "#services",
                                      variant: "outline" as const,
                                    },
                                  ]
                                : []),
                            ];

                            const updateHeroButtons = (next: typeof heroBtns) => {
                              updateWidgetSettings(selectedNode.id, {
                                buttons: next,
                                ...(next[0]
                                  ? { buttonText: next[0].text, buttonHref: next[0].href }
                                  : {}),
                              });
                              if (next[0]) {
                                setSite({
                                  ...site,
                                  sections: {
                                    ...site.sections,
                                    hero: { ...site.sections.hero, ctaText: next[0].text },
                                  },
                                });
                              }
                            };

                            return (
                              <div className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-2.5">
                                <div className="flex items-center justify-between">
                                  <Label className="text-xs font-bold">
                                    Hero Buttons & Hyperlinks ({heroBtns.length})
                                  </Label>
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    onClick={() =>
                                      updateHeroButtons([
                                        ...heroBtns,
                                        {
                                          id: `hero-btn-${heroBtns.length + 1}-${Date.now().toString(36)}`,
                                          text: "New Button",
                                          href: "#contact",
                                          variant: heroBtns.length % 2 === 1 ? "outline" : "solid",
                                        },
                                      ])
                                    }
                                  >
                                    <Plus className="mr-1 h-3 w-3" /> Add
                                  </Button>
                                </div>
                                {heroBtns.map((btn, idx) => (
                                  <div
                                    key={btn.id || idx}
                                    className="space-y-1.5 rounded-lg border border-border/60 bg-background p-2"
                                  >
                                    <div className="flex items-center gap-1.5">
                                      <Input
                                        value={btn.text}
                                        placeholder="Button Label"
                                        className="h-7 text-xs"
                                        onChange={(e) => {
                                          const next = heroBtns.map((b, i) =>
                                            i === idx ? { ...b, text: e.target.value } : b
                                          );
                                          updateHeroButtons(next);
                                        }}
                                      />
                                      <Button
                                        type="button"
                                        size="icon-xs"
                                        variant="ghost"
                                        className="text-destructive"
                                        onClick={() =>
                                          updateHeroButtons(heroBtns.filter((_, i) => i !== idx))
                                        }
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </Button>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <Input
                                        value={btn.href}
                                        placeholder="#contact, /courses, https://..."
                                        className="h-7 text-xs font-mono"
                                        onChange={(e) => {
                                          const next = heroBtns.map((b, i) =>
                                            i === idx ? { ...b, href: e.target.value } : b
                                          );
                                          updateHeroButtons(next);
                                        }}
                                      />
                                      <Select
                                        value=""
                                        onValueChange={(val) => {
                                          if (!val) return;
                                          const next = heroBtns.map((b, i) =>
                                            i === idx ? { ...b, href: val } : b
                                          );
                                          updateHeroButtons(next);
                                        }}
                                      >
                                        <SelectTrigger className="h-7 text-[11px]">
                                          <SelectValue placeholder="Pick Page / Section" />
                                        </SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="#contact">Contact Section</SelectItem>
                                          <SelectItem value="#services">Services / Programs</SelectItem>
                                          <SelectItem value="#courses">Courses Section</SelectItem>
                                          <SelectItem value="/courses">All Courses Page</SelectItem>
                                          <SelectItem value="#reviews">Reviews Section</SelectItem>
                                          <SelectItem value="#faqs">FAQs Section</SelectItem>
                                          <SelectItem value="/learn/sign-up">Student Sign Up</SelectItem>
                                          {customPages.map((pg) => (
                                            <SelectItem key={pg.id} value={`/${pg.slug}`}>
                                              Page: {pg.title}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant={btn.variant !== "outline" ? "default" : "outline"}
                                        className="h-6 flex-1 text-[10px]"
                                        onClick={() =>
                                          updateHeroButtons(
                                            heroBtns.map((b, i) =>
                                              i === idx ? { ...b, variant: "solid" } : b
                                            )
                                          )
                                        }
                                      >
                                        Solid
                                      </Button>
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant={btn.variant === "outline" ? "default" : "outline"}
                                        className="h-6 flex-1 text-[10px]"
                                        onClick={() =>
                                          updateHeroButtons(
                                            heroBtns.map((b, i) =>
                                              i === idx ? { ...b, variant: "outline" } : b
                                            )
                                          )
                                        }
                                      >
                                        Outline
                                      </Button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            );
                          })()}
                          <div className="space-y-1">
                            <Label className="text-xs">Hero Banner (ImageKit / Unsplash)</Label>
                            <MediaUploader
                              category="banners"
                              value={selectedNode.settings?.imageUrl ?? site.sections.hero.heroImageUrl}
                              onUploaded={(asset) => {
                                updateWidgetSettings(selectedNode.id, { imageUrl: asset.url });
                                setSite({
                                  ...site,
                                  sections: {
                                    ...site.sections,
                                    hero: { ...site.sections.hero, heroImageUrl: asset.url },
                                  },
                                });
                              }}
                              onRemove={() => {
                                updateWidgetSettings(selectedNode.id, { imageUrl: "" });
                                setSite({
                                  ...site,
                                  sections: {
                                    ...site.sections,
                                    hero: { ...site.sections.hero, heroImageUrl: "" },
                                  },
                                });
                              }}
                            />
                          </div>
                        </>
                      )}

                      {selectedNode.widgetType === "about" && (
                        <>
                          <div className="space-y-1">
                            <Label className="text-xs">About Title</Label>
                            <Input
                              value={selectedNode.settings?.heading ?? site.sections.about.title}
                              onChange={(e) => {
                                updateWidgetSettings(selectedNode.id, { heading: e.target.value });
                                setSite({
                                  ...site,
                                  sections: {
                                    ...site.sections,
                                    about: { ...site.sections.about, title: e.target.value },
                                  },
                                });
                              }}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">About Story</Label>
                            <Textarea
                              rows={4}
                              value={selectedNode.settings?.body ?? site.sections.about.body}
                              onChange={(e) => {
                                updateWidgetSettings(selectedNode.id, { body: e.target.value });
                                setSite({
                                  ...site,
                                  sections: {
                                    ...site.sections,
                                    about: { ...site.sections.about, body: e.target.value },
                                  },
                                });
                              }}
                            />
                          </div>
                        </>
                      )}

                      {selectedNode.widgetType === "courses" && (
                        <>
                          <div className="space-y-1">
                            <Label className="text-xs">Courses Section Heading</Label>
                            <Input
                              placeholder="Featured Courses & Cohorts"
                              value={selectedNode.settings?.heading ?? ""}
                              onChange={(e) =>
                                updateWidgetSettings(selectedNode.id, { heading: e.target.value })
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Subheadline</Label>
                            <Textarea
                              rows={2}
                              placeholder="Learn step-by-step with video modules and student access..."
                              value={selectedNode.settings?.subheadline ?? ""}
                              onChange={(e) =>
                                updateWidgetSettings(selectedNode.id, { subheadline: e.target.value })
                              }
                            />
                          </div>
                          <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3 text-xs text-muted-foreground">
                            Visitors automatically see <strong>Student Sign Up</strong> (`/learn/sign-up`),{" "}
                            <strong>Student Login</strong>, and live enrollment cards for your{" "}
                            <strong>{courses.length}</strong> published LMS course(s).
                          </div>
                          <Link
                            href={`/u/${uid}/dashboard/courses`}
                            className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-primary/40 bg-primary/5 text-xs font-semibold text-primary hover:bg-primary/10"
                          >
                            Manage Courses & Curriculum in LMS →
                          </Link>
                        </>
                      )}

                      {selectedNode.widgetType === "services" && (
                        <>
                          <div className="space-y-1">
                            <Label className="text-xs">Section Title</Label>
                            <Input
                              placeholder="Programs & Pricing"
                              value={selectedNode.settings?.heading ?? site.sections.servicesTitle ?? ""}
                              onChange={(e) => {
                                updateWidgetSettings(selectedNode.id, { heading: e.target.value });
                                setSite({
                                  ...site,
                                  sections: { ...site.sections, servicesTitle: e.target.value },
                                });
                              }}
                            />
                          </div>
                          <label className="flex items-center justify-between rounded-xl border border-border/70 p-2.5 text-xs">
                            <span>Show Service Pricing</span>
                            <Switch
                              checked={site.sections.showPricing}
                              onCheckedChange={(v) =>
                                setSite({ ...site, sections: { ...site.sections, showPricing: v } })
                              }
                            />
                          </label>
                          <Link
                            href={`/u/${uid}/dashboard/services`}
                            className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-primary/40 bg-primary/5 text-xs font-semibold text-primary hover:bg-primary/10"
                          >
                            Manage Courses, Stock Covers & Subscriptions →
                          </Link>
                        </>
                      )}

                      {selectedNode.widgetType === "gallery" && (
                        <div className="space-y-2.5">
                          <MediaUploader
                            category="gallery"
                            label="Add Unsplash Stock or Upload Photo"
                            onUploaded={(asset) =>
                              setSite({
                                ...site,
                                sections: {
                                  ...site.sections,
                                  showGallery: true,
                                  gallery: [
                                    ...site.sections.gallery,
                                    { url: asset.url, caption: asset.fileName },
                                  ],
                                },
                              })
                            }
                          />
                          {site.sections.gallery.map((g, idx) => (
                            <div key={idx} className="flex items-center gap-2 rounded-lg border border-border/60 p-1.5">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={g.url} alt="" className="h-9 w-12 rounded object-cover" />
                              <Input
                                value={g.caption ?? ""}
                                onChange={(e) =>
                                  setSite({
                                    ...site,
                                    sections: {
                                      ...site.sections,
                                      gallery: site.sections.gallery.map((item, i) =>
                                        i === idx ? { ...item, caption: e.target.value } : item
                                      ),
                                    },
                                  })
                                }
                              />
                              <Button
                                type="button"
                                size="icon-xs"
                                variant="ghost"
                                onClick={() =>
                                  setSite({
                                    ...site,
                                    sections: {
                                      ...site.sections,
                                      gallery: site.sections.gallery.filter((_, i) => i !== idx),
                                    },
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}

                      {selectedNode.widgetType === "testimonials" && (
                        <div className="space-y-2">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              setSite({
                                ...site,
                                sections: {
                                  ...site.sections,
                                  testimonials: [
                                    ...site.sections.testimonials,
                                    { author: "Client", role: "Member", quote: "Awesome experience!", rating: 5 },
                                  ],
                                },
                              })
                            }
                          >
                            <Plus className="mr-1 h-3 w-3" /> Add Testimonial
                          </Button>
                          {site.sections.testimonials.map((t, idx) => (
                            <div key={idx} className="space-y-1.5 rounded-lg border border-border/60 p-2">
                              <div className="flex gap-1.5">
                                <Input
                                  value={t.author}
                                  onChange={(e) =>
                                    setSite({
                                      ...site,
                                      sections: {
                                        ...site.sections,
                                        testimonials: site.sections.testimonials.map((it, i) =>
                                          i === idx ? { ...it, author: e.target.value } : it
                                        ),
                                      },
                                    })
                                  }
                                />
                                <Button
                                  type="button"
                                  size="icon-xs"
                                  variant="ghost"
                                  onClick={() =>
                                    setSite({
                                      ...site,
                                      sections: {
                                        ...site.sections,
                                        testimonials: site.sections.testimonials.filter((_, i) => i !== idx),
                                      },
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                                </Button>
                              </div>
                              <Textarea
                                rows={2}
                                value={t.quote}
                                onChange={(e) =>
                                  setSite({
                                    ...site,
                                    sections: {
                                      ...site.sections,
                                      testimonials: site.sections.testimonials.map((it, i) =>
                                        i === idx ? { ...it, quote: e.target.value } : it
                                      ),
                                    },
                                  })
                                }
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {selectedNode.widgetType === "faqs" && (
                        <div className="space-y-3">
                          <div className="space-y-1">
                            <Label className="text-xs">FAQ Section Heading</Label>
                            <Input
                              placeholder="Frequently Asked Questions"
                              value={selectedNode.settings?.heading ?? ""}
                              onChange={(e) =>
                                updateWidgetSettings(selectedNode.id, { heading: e.target.value })
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">FAQ Subtitle (Optional)</Label>
                            <Input
                              placeholder="Quick answers to common questions"
                              value={selectedNode.settings?.subheadline ?? ""}
                              onChange={(e) =>
                                updateWidgetSettings(selectedNode.id, { subheadline: e.target.value })
                              }
                            />
                          </div>
                          <div className="flex items-center justify-between pt-1">
                            <Label className="text-xs font-semibold">FAQ Accordion Items</Label>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                setSite({
                                  ...site,
                                  sections: {
                                    ...site.sections,
                                    faqs: [
                                      ...site.sections.faqs,
                                      { question: "New Question?", answer: "Write your detailed answer here." },
                                    ],
                                  },
                                })
                              }
                            >
                              <Plus className="mr-1 h-3 w-3" /> Add FAQ
                            </Button>
                          </div>
                          {site.sections.faqs.map((f, idx) => (
                            <div key={idx} className="space-y-1.5 rounded-lg border border-border/60 p-2">
                              <div className="flex gap-1.5">
                                <Input
                                  value={f.question}
                                  onChange={(e) =>
                                    setSite({
                                      ...site,
                                      sections: {
                                        ...site.sections,
                                        faqs: site.sections.faqs.map((it, i) =>
                                          i === idx ? { ...it, question: e.target.value } : it
                                        ),
                                      },
                                    })
                                  }
                                />
                                <Button
                                  type="button"
                                  size="icon-xs"
                                  variant="ghost"
                                  onClick={() =>
                                    setSite({
                                      ...site,
                                      sections: {
                                        ...site.sections,
                                        faqs: site.sections.faqs.filter((_, i) => i !== idx),
                                      },
                                    })
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                                </Button>
                              </div>
                              <Textarea
                                rows={2}
                                value={f.answer}
                                onChange={(e) =>
                                  setSite({
                                    ...site,
                                    sections: {
                                      ...site.sections,
                                      faqs: site.sections.faqs.map((it, i) =>
                                        i === idx ? { ...it, answer: e.target.value } : it
                                      ),
                                    },
                                  })
                                }
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {selectedNode.widgetType === "contact" && (
                        <div className="space-y-2.5">
                          <div className="grid gap-2 sm:grid-cols-2">
                            <div className="space-y-1">
                              <Label className="text-xs">WhatsApp</Label>
                              <Input
                                value={site.branding.whatsappNumber ?? ""}
                                onChange={(e) =>
                                  setSite({
                                    ...site,
                                    branding: { ...site.branding, whatsappNumber: e.target.value },
                                  })
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Phone</Label>
                              <Input
                                value={site.branding.phone ?? ""}
                                onChange={(e) =>
                                  setSite({
                                    ...site,
                                    branding: { ...site.branding, phone: e.target.value },
                                  })
                                }
                              />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">WhatsApp Pre-filled Message</Label>
                            <Input
                              placeholder={`Hi ${site.branding.businessName}, I'd like to inquire...`}
                              value={site.sections.whatsappPrefillText ?? ""}
                              onChange={(e) =>
                                setSite({
                                  ...site,
                                  sections: { ...site.sections, whatsappPrefillText: e.target.value },
                                })
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Address (Map Embed)</Label>
                            <Input
                              value={site.branding.address ?? ""}
                              onChange={(e) =>
                                setSite({
                                  ...site,
                                  branding: { ...site.branding, address: e.target.value },
                                })
                              }
                            />
                          </div>
                          <label className="flex items-center justify-between rounded-xl border border-border/70 p-2.5 text-xs">
                            <span>Show Google Map</span>
                            <Switch
                              checked={site.sections.showMap !== false}
                              onCheckedChange={(v) =>
                                setSite({ ...site, sections: { ...site.sections, showMap: v } })
                              }
                            />
                          </label>
                        </div>
                      )}

                      {/* Atomic Widget Controls (Heading / Text / Image / Button / CTA / Spacer) */}
                      {(selectedNode.widgetType === "heading" ||
                        selectedNode.widgetType === "text" ||
                        selectedNode.widgetType === "image" ||
                        selectedNode.widgetType === "cta") && (
                        <div className="space-y-1">
                          <Label className="text-xs">Heading / Caption</Label>
                          <Input
                            value={selectedNode.settings?.heading ?? ""}
                            onChange={(e) =>
                              updateWidgetSettings(selectedNode.id, { heading: e.target.value })
                            }
                          />
                        </div>
                      )}

                      {selectedNode.widgetType === "heading" && (
                        <div className="space-y-1">
                          <Label className="text-xs">Subheadline</Label>
                          <Input
                            value={selectedNode.settings?.subheadline ?? ""}
                            onChange={(e) =>
                              updateWidgetSettings(selectedNode.id, { subheadline: e.target.value })
                            }
                          />
                        </div>
                      )}

                      {(selectedNode.widgetType === "text" || selectedNode.widgetType === "cta") && (
                        <div className="space-y-1">
                          <Label className="text-xs">Body Text</Label>
                          <Textarea
                            rows={3}
                            value={selectedNode.settings?.body ?? ""}
                            onChange={(e) =>
                              updateWidgetSettings(selectedNode.id, { body: e.target.value })
                            }
                          />
                        </div>
                      )}

                      {(selectedNode.widgetType === "button" || selectedNode.widgetType === "cta") && (
                        <div className="space-y-3">
                          <div className="grid gap-2 sm:grid-cols-2">
                            <div className="space-y-1">
                              <Label className="text-xs">Button Text</Label>
                              <Input
                                value={selectedNode.settings?.buttonText ?? ""}
                                onChange={(e) =>
                                  updateWidgetSettings(selectedNode.id, { buttonText: e.target.value })
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Button Link</Label>
                              <Input
                                value={selectedNode.settings?.buttonHref ?? `/site/${site.slug}/#contact`}
                                placeholder={`/site/${site.slug}/#contact`}
                                onChange={(e) =>
                                  updateWidgetSettings(selectedNode.id, { buttonHref: e.target.value })
                                }
                              />
                            </div>
                          </div>

                          {selectedNode.widgetType === "button" && (
                            <div className="space-y-2.5 rounded-xl border border-border/70 p-3">
                              <div className="grid grid-cols-3 gap-2">
                                <div className="space-y-1">
                                  <Label className="text-[11px]">Width</Label>
                                  <Select
                                    value={selectedNode.settings?.buttonWidth ?? "auto"}
                                    onValueChange={(v) =>
                                      v &&
                                      updateWidgetSettings(selectedNode.id, {
                                        buttonWidth: v as "auto" | "full",
                                      })
                                    }
                                  >
                                    <SelectTrigger className="h-8 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="auto">Fit Content</SelectItem>
                                      <SelectItem value="full">Full Width</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-[11px]">Size</Label>
                                  <Select
                                    value={selectedNode.settings?.buttonSize ?? "md"}
                                    onValueChange={(v) =>
                                      v &&
                                      updateWidgetSettings(selectedNode.id, {
                                        buttonSize: v as "sm" | "md" | "lg" | "xl",
                                      })
                                    }
                                  >
                                    <SelectTrigger className="h-8 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="sm">Small</SelectItem>
                                      <SelectItem value="md">Medium</SelectItem>
                                      <SelectItem value="lg">Large</SelectItem>
                                      <SelectItem value="xl">Extra Large</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-[11px]">Style</Label>
                                  <Select
                                    value={selectedNode.settings?.buttonVariant ?? "solid"}
                                    onValueChange={(v) =>
                                      v &&
                                      updateWidgetSettings(selectedNode.id, {
                                        buttonVariant: v as "solid" | "outline" | "ghost",
                                      })
                                    }
                                  >
                                    <SelectTrigger className="h-8 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="solid">Solid</SelectItem>
                                      <SelectItem value="outline">Outline</SelectItem>
                                      <SelectItem value="ghost">Soft Ghost</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>

                              <div className="space-y-2 border-t border-border/50 pt-2">
                                <div className="flex items-center justify-between">
                                  <Label className="text-[11px] font-semibold">
                                    Multi-Button Group ({selectedNode.settings?.buttons?.length ?? 0})
                                  </Label>
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    onClick={() => {
                                      const existing = selectedNode.settings?.buttons ?? [
                                        {
                                          id: `btn-1-${Date.now().toString(36)}`,
                                          text: selectedNode.settings?.buttonText || "Get Started",
                                          href: selectedNode.settings?.buttonHref || "#contact",
                                          variant: selectedNode.settings?.buttonVariant || "solid",
                                          fullWidth: selectedNode.settings?.buttonWidth === "full",
                                        },
                                      ];
                                      updateWidgetSettings(selectedNode.id, {
                                        buttons: [
                                          ...existing,
                                          {
                                            id: `btn-${existing.length + 1}-${Date.now().toString(36)}`,
                                            text: `Action ${existing.length + 1}`,
                                            href: "#contact",
                                            variant: "outline",
                                            fullWidth: false,
                                          },
                                        ],
                                      });
                                    }}
                                  >
                                    <Plus className="mr-1 h-3 w-3" /> Add Button
                                  </Button>
                                </div>

                                {(selectedNode.settings?.buttons ?? []).map((btn, idx) => (
                                  <div key={btn.id} className="space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-2">
                                    <div className="flex items-center gap-1.5">
                                      <Input
                                        value={btn.text}
                                        placeholder="Label"
                                        className="h-7 text-xs"
                                        onChange={(e) => {
                                          const next = [...(selectedNode.settings?.buttons ?? [])];
                                          next[idx] = { ...btn, text: e.target.value };
                                          updateWidgetSettings(selectedNode.id, { buttons: next });
                                        }}
                                      />
                                      <Input
                                        value={btn.href}
                                        placeholder="#contact"
                                        className="h-7 text-xs"
                                        onChange={(e) => {
                                          const next = [...(selectedNode.settings?.buttons ?? [])];
                                          next[idx] = { ...btn, href: e.target.value };
                                          updateWidgetSettings(selectedNode.id, { buttons: next });
                                        }}
                                      />
                                      <Button
                                        type="button"
                                        size="icon-xs"
                                        variant="ghost"
                                        onClick={() => {
                                          const next = (selectedNode.settings?.buttons ?? []).filter(
                                            (_, bIdx) => bIdx !== idx
                                          );
                                          updateWidgetSettings(selectedNode.id, {
                                            buttons: next.length > 0 ? next : undefined,
                                          });
                                        }}
                                      >
                                        <Trash2 className="h-3 w-3 text-destructive" />
                                      </Button>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                      <select
                                        value={btn.variant ?? "solid"}
                                        onChange={(e) => {
                                          const next = [...(selectedNode.settings?.buttons ?? [])];
                                          next[idx] = {
                                            ...btn,
                                            variant: e.target.value as "solid" | "outline" | "ghost",
                                          };
                                          updateWidgetSettings(selectedNode.id, { buttons: next });
                                        }}
                                        className="h-6 rounded border border-border bg-background px-1.5 text-[11px]"
                                      >
                                        <option value="solid">Solid</option>
                                        <option value="outline">Outline</option>
                                        <option value="ghost">Ghost</option>
                                      </select>
                                      <label className="flex items-center gap-1">
                                        <input
                                          type="checkbox"
                                          checked={Boolean(btn.fullWidth)}
                                          onChange={(e) => {
                                            const next = [...(selectedNode.settings?.buttons ?? [])];
                                            next[idx] = { ...btn, fullWidth: e.target.checked };
                                            updateWidgetSettings(selectedNode.id, { buttons: next });
                                          }}
                                        />
                                        Full Width
                                      </label>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {selectedNode.widgetType === "image" && (
                        <MediaUploader
                          category="gallery"
                          value={selectedNode.settings?.imageUrl}
                          onUploaded={(asset) =>
                            updateWidgetSettings(selectedNode.id, { imageUrl: asset.url })
                          }
                          onRemove={() =>
                            updateWidgetSettings(selectedNode.id, { imageUrl: "" })
                          }
                        />
                      )}

                      {selectedNode.widgetType === "video" && (
                        <div className="space-y-1">
                          <Label className="text-xs">YouTube or Video Embed URL</Label>
                          <Input
                            value={selectedNode.settings?.videoUrl ?? ""}
                            placeholder="https://www.youtube.com/watch?v=..."
                            onChange={(e) =>
                              updateWidgetSettings(selectedNode.id, { videoUrl: e.target.value })
                            }
                          />
                        </div>
                      )}

                      {selectedNode.widgetType === "html" && (
                        <div className="space-y-2">
                          <Label className="flex items-center gap-1.5 text-xs">
                            <Code2 className="h-3.5 w-3.5 text-indigo-500" /> Custom HTML Code
                          </Label>
                          <HtmlCodeEditor
                            value={selectedNode.settings?.body ?? ""}
                            height="220px"
                            onChange={(val) => updateWidgetSettings(selectedNode.id, { body: val })}
                            placeholder="<section>...</section>"
                          />
                          <p className="text-[10px] text-muted-foreground">
                            Supports custom HTML markup, inline styles, and scoped &lt;style&gt; blocks.
                          </p>
                        </div>
                      )}

                      {selectedNode.widgetType === "payment" && (
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <Label className="text-xs">Default Amount (INR)</Label>
                            <Input
                              type="number"
                              min={0}
                              value={selectedNode.settings?.paymentAmount ?? 499}
                              onChange={(e) =>
                                updateWidgetSettings(selectedNode.id, {
                                  paymentAmount: Number(e.target.value) || 0,
                                })
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Payment Description</Label>
                            <Input
                              value={selectedNode.settings?.paymentDescription ?? ""}
                              placeholder="Course fee / Consultation deposit"
                              onChange={(e) =>
                                updateWidgetSettings(selectedNode.id, {
                                  paymentDescription: e.target.value,
                                })
                              }
                            />
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="w-full"
                            onClick={() => setPaymentsOpen(true)}
                          >
                            <CreditCard className="mr-1.5 h-3.5 w-3.5" /> Configure UPI, QR &amp; Razorpay
                          </Button>
                        </div>
                      )}

                      {selectedNode.widgetType === "pricing" && (() => {
                        const plans =
                          selectedNode.settings?.pricingPlans && selectedNode.settings.pricingPlans.length > 0
                            ? selectedNode.settings.pricingPlans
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

                        return (
                          <div className="space-y-3 rounded-xl border border-border/70 p-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-bold">Pricing Plans ({plans.length})</Label>
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() =>
                                  updateWidgetSettings(selectedNode.id, {
                                    pricingPlans: [
                                      ...plans,
                                      {
                                        name: `Plan ${plans.length + 1}`,
                                        price: "₹1,499",
                                        description: "New package",
                                        features: ["Feature 1", "Feature 2"],
                                        ctaText: "Select Plan",
                                      },
                                    ],
                                  })
                                }
                              >
                                <Plus className="mr-1 h-3 w-3" /> Add Plan
                              </Button>
                            </div>
                            {plans.map((plan, idx) => (
                              <div key={idx} className="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <Input
                                    value={plan.name}
                                    placeholder="Plan name"
                                    className="h-7 text-xs font-semibold"
                                    onChange={(e) => {
                                      const next = plans.map((p, i) =>
                                        i === idx ? { ...p, name: e.target.value } : p
                                      );
                                      updateWidgetSettings(selectedNode.id, { pricingPlans: next });
                                    }}
                                  />
                                  <Input
                                    value={plan.price}
                                    placeholder="₹999"
                                    className="h-7 w-24 text-xs"
                                    onChange={(e) => {
                                      const next = plans.map((p, i) =>
                                        i === idx ? { ...p, price: e.target.value } : p
                                      );
                                      updateWidgetSettings(selectedNode.id, { pricingPlans: next });
                                    }}
                                  />
                                  {plans.length > 1 && (
                                    <Button
                                      type="button"
                                      size="icon-xs"
                                      variant="ghost"
                                      onClick={() =>
                                        updateWidgetSettings(selectedNode.id, {
                                          pricingPlans: plans.filter((_, i) => i !== idx),
                                        })
                                      }
                                    >
                                      <Trash2 className="h-3 w-3 text-destructive" />
                                    </Button>
                                  )}
                                </div>
                                <Input
                                  value={plan.description ?? ""}
                                  placeholder="Short description"
                                  className="h-7 text-xs"
                                  onChange={(e) => {
                                    const next = plans.map((p, i) =>
                                      i === idx ? { ...p, description: e.target.value } : p
                                    );
                                    updateWidgetSettings(selectedNode.id, { pricingPlans: next });
                                  }}
                                />
                                <Textarea
                                  rows={2}
                                  value={(plan.features ?? []).join("\n")}
                                  placeholder="One feature per line"
                                  className="text-xs"
                                  onChange={(e) => {
                                    const feats = e.target.value
                                      .split("\n")
                                      .map((f) => f.trim())
                                      .filter(Boolean);
                                    const next = plans.map((p, i) =>
                                      i === idx ? { ...p, features: feats } : p
                                    );
                                    updateWidgetSettings(selectedNode.id, { pricingPlans: next });
                                  }}
                                />
                                <div className="flex items-center justify-between gap-2">
                                  <Input
                                    value={plan.ctaText ?? ""}
                                    placeholder="Button text"
                                    className="h-7 text-xs"
                                    onChange={(e) => {
                                      const next = plans.map((p, i) =>
                                        i === idx ? { ...p, ctaText: e.target.value } : p
                                      );
                                      updateWidgetSettings(selectedNode.id, { pricingPlans: next });
                                    }}
                                  />
                                  <label className="flex shrink-0 items-center gap-1 text-[11px]">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(plan.highlighted)}
                                      onChange={(e) => {
                                        const next = plans.map((p, i) =>
                                          i === idx ? { ...p, highlighted: e.target.checked } : p
                                        );
                                        updateWidgetSettings(selectedNode.id, { pricingPlans: next });
                                      }}
                                    />
                                    Featured
                                  </label>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}

                      {/* Shared Style Controls on Any Widget */}
                      <div className="space-y-2.5 border-t border-border/60 pt-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Widget Style & Colors
                        </p>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="xs"
                            variant={selectedNode.settings?.align !== "center" && selectedNode.settings?.align !== "right" ? "default" : "outline"}
                            onClick={() => updateWidgetSettings(selectedNode.id, { align: "left" })}
                          >
                            <AlignLeft className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant={selectedNode.settings?.align === "center" ? "default" : "outline"}
                            onClick={() => updateWidgetSettings(selectedNode.id, { align: "center" })}
                          >
                            <AlignCenter className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant={selectedNode.settings?.align === "right" ? "default" : "outline"}
                            onClick={() => updateWidgetSettings(selectedNode.id, { align: "right" })}
                          >
                            <AlignRight className="h-3.5 w-3.5" />
                          </Button>
                          <Select
                            value={selectedNode.settings?.padding ?? "none"}
                            onValueChange={(v) =>
                              v &&
                              updateWidgetSettings(selectedNode.id, {
                                padding: v as WidgetSettings["padding"],
                              })
                            }
                          >
                            <SelectTrigger className="ml-auto h-7 w-28 text-xs">
                              <SelectValue placeholder="Padding" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">No Pad</SelectItem>
                              <SelectItem value="sm">Pad SM</SelectItem>
                              <SelectItem value="md">Pad MD</SelectItem>
                              <SelectItem value="lg">Pad LG</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-xs">Background Color</Label>
                            <ColorPickerField
                              value={selectedNode.settings?.bgColor || site.theme.primaryColor}
                              onChange={(hex) =>
                                updateWidgetSettings(selectedNode.id, { bgColor: hex })
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Text Color</Label>
                            <ColorPickerField
                              value={selectedNode.settings?.textColor || "#0f172a"}
                              onChange={(hex) =>
                                updateWidgetSettings(selectedNode.id, { textColor: hex })
                              }
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* NAVBAR INSPECTOR */}
                  {selectedBlock === "navbar" && (
                    <div className="space-y-3.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-primary">
                        Header & Navbar Customizer
                      </p>
                      <div className="space-y-2 rounded-xl border border-border/70 p-3 text-xs">
                        <label className="flex items-center justify-between">
                          <span>Show Business Logo</span>
                          <Switch checked={navbar.showLogo} onCheckedChange={(v) => updateNavbar({ showLogo: v })} />
                        </label>
                        <label className="flex items-center justify-between">
                          <span>Sticky Top Navbar</span>
                          <Switch checked={navbar.sticky} onCheckedChange={(v) => updateNavbar({ sticky: v })} />
                        </label>
                        <label className="flex items-center justify-between">
                          <span>Visitor Light/Dark Mode Toggle</span>
                          <Switch
                            checked={navbar.showThemeToggle}
                            onCheckedChange={(v) => updateNavbar({ showThemeToggle: v })}
                          />
                        </label>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs">Business Logo (Navbar &amp; Footer)</Label>
                        <MediaUploader
                          category="logo"
                          value={site.branding.logoUrl}
                          label="Upload or replace logo"
                          onUploaded={async (asset) => {
                            setSite({
                              ...site,
                              branding: { ...site.branding, logoUrl: asset.url },
                            });
                            try {
                              await apiFetch("/api/business", {
                                method: "PATCH",
                                body: JSON.stringify({ logo: asset.url }),
                              });
                            } catch {
                              // Website state is updated; business sync is best-effort
                            }
                          }}
                          onRemove={async () => {
                            setSite({
                              ...site,
                              branding: { ...site.branding, logoUrl: "" },
                            });
                            try {
                              await apiFetch("/api/business", {
                                method: "PATCH",
                                body: JSON.stringify({ logo: "" }),
                              });
                            } catch {
                              // ignore
                            }
                          }}
                        />
                      </div>

                      <div className="space-y-2 rounded-xl border border-border/70 p-3">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold">Show Primary Header Button</Label>
                          <Switch
                            checked={navbar.showCta !== false}
                            onCheckedChange={(v) => updateNavbar({ showCta: v })}
                          />
                        </div>
                        {navbar.showCta !== false && (
                          <div className="grid gap-2 sm:grid-cols-2">
                            <Input
                              value={navbar.ctaLabel}
                              placeholder="Book Now"
                              onChange={(e) => updateNavbar({ ctaLabel: e.target.value })}
                            />
                            <Input
                              value={navbar.ctaHref ?? "#contact"}
                              placeholder="#contact"
                              onChange={(e) => updateNavbar({ ctaHref: e.target.value })}
                            />
                          </div>
                        )}

                        <div className="space-y-1.5 border-t border-border/50 pt-2">
                          <div className="flex items-center justify-between">
                            <Label className="text-[11px] font-semibold">
                              Custom Header Buttons ({navbar.buttons?.length ?? 0})
                            </Label>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => {
                                const cur = navbar.buttons ?? [
                                  {
                                    id: `hdr-${Date.now().toString(36)}`,
                                    label: navbar.ctaLabel || "Book Now",
                                    href: navbar.ctaHref || "#contact",
                                    variant: "solid" as const,
                                  },
                                ];
                                updateNavbar({
                                  buttons: [
                                    ...cur,
                                    {
                                      id: `hdr-${cur.length + 1}-${Date.now().toString(36)}`,
                                      label: "Contact",
                                      href: "#contact",
                                      variant: "outline" as const,
                                    },
                                  ],
                                });
                              }}
                            >
                              <Plus className="mr-1 h-3 w-3" /> Add Button
                            </Button>
                          </div>

                          {(navbar.buttons ?? []).map((hb, idx) => (
                            <div key={hb.id} className="flex items-center gap-1.5">
                              <Input
                                value={hb.label}
                                className="h-7 text-xs"
                                placeholder="Label"
                                onChange={(e) => {
                                  const next = [...(navbar.buttons ?? [])];
                                  next[idx] = { ...hb, label: e.target.value };
                                  updateNavbar({ buttons: next });
                                }}
                              />
                              <Input
                                value={hb.href}
                                className="h-7 text-xs"
                                placeholder="#contact"
                                onChange={(e) => {
                                  const next = [...(navbar.buttons ?? [])];
                                  next[idx] = { ...hb, href: e.target.value };
                                  updateNavbar({ buttons: next });
                                }}
                              />
                              <select
                                value={hb.variant ?? "solid"}
                                onChange={(e) => {
                                  const next = [...(navbar.buttons ?? [])];
                                  next[idx] = { ...hb, variant: e.target.value as "solid" | "outline" };
                                  updateNavbar({ buttons: next });
                                }}
                                className="h-7 rounded border border-border bg-background px-1 text-[11px]"
                              >
                                <option value="solid">Solid</option>
                                <option value="outline">Outline</option>
                              </select>
                              <Button
                                type="button"
                                size="icon-xs"
                                variant="ghost"
                                onClick={() => {
                                  const next = (navbar.buttons ?? []).filter((_, i) => i !== idx);
                                  updateNavbar({ buttons: next.length > 0 ? next : undefined });
                                }}
                              >
                                <Trash2 className="h-3 w-3 text-destructive" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2 border-t border-border/60 pt-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <Label className="text-xs font-semibold">Navigation Links</Label>
                            <p className="text-[10px] text-muted-foreground">Drag grip handle to reorder</p>
                          </div>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              updateNavbar({
                                links: [
                                  ...navbar.links,
                                  {
                                    id: nextTreeNodeId("nav"),
                                    label: "New Link",
                                    href: `/site/${site.slug}/#contact`,
                                  },
                                ],
                              })
                            }
                          >
                            <Plus className="mr-1 h-3 w-3" /> Add Link
                          </Button>
                        </div>

                        {customPages.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 text-[10px]">
                            <span className="text-muted-foreground">Link custom page:</span>
                            {customPages.map((pg) => (
                              <button
                                key={pg.id}
                                type="button"
                                onClick={() =>
                                  updateNavbar({
                                    links: [
                                      ...navbar.links,
                                      {
                                        id: nextTreeNodeId(`nav-${pg.id}`),
                                        label: pg.title,
                                        href: `/site/${site.slug}/${pg.slug}`,
                                      },
                                    ],
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-2 py-0.5 font-medium text-primary hover:bg-primary/10"
                              >
                                <Link2 className="h-2.5 w-2.5" /> + {pg.title}
                              </button>
                            ))}
                          </div>
                        )}

                        <SortableLinkList
                          items={navbar.links}
                          slug={site.slug}
                          onChange={(nextLinks) => updateNavbar({ links: nextLinks })}
                        />
                      </div>
                    </div>
                  )}

                  {/* FOOTER INSPECTOR (Logo/Initial, Links, Images & Copyright) */}
                  {selectedBlock === "footer" && (() => {
                    const footerCfg = site.sections.footer ?? {
                      showLogo: true,
                      tagline: site.branding.tagline ?? "",
                      copyrightText: site.sections.footerNote ?? "",
                      links: [],
                      images: [],
                      socialLinks: [],
                    };
                    const updateFooter = (patch: Partial<typeof footerCfg>) => {
                      setAutosaveStatus("unsaved");
                      setSite({
                        ...site,
                        sections: {
                          ...site.sections,
                          footer: { ...footerCfg, ...patch },
                        },
                      });
                    };

                    return (
                      <div className="space-y-3.5">
                        <p className="text-xs font-bold uppercase tracking-wider text-primary">
                          Footer Customizer
                        </p>

                        <label className="flex items-center justify-between rounded-xl border border-border/70 p-2.5 text-xs">
                          <span>Show Logo (or Business Initial)</span>
                          <Switch
                            checked={footerCfg.showLogo !== false}
                            onCheckedChange={(v) => updateFooter({ showLogo: v })}
                          />
                        </label>

                        <div className="space-y-1">
                          <Label className="text-xs">Footer Tagline</Label>
                          <Input
                            placeholder={site.branding.tagline || "Short footer description"}
                            value={footerCfg.tagline ?? ""}
                            onChange={(e) => updateFooter({ tagline: e.target.value })}
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">Copyright Text</Label>
                          <Input
                            placeholder={`© ${new Date().getFullYear()} ${site.branding.businessName}`}
                            value={footerCfg.copyrightText ?? site.sections.footerNote ?? ""}
                            onChange={(e) =>
                              setSite({
                                ...site,
                                sections: {
                                  ...site.sections,
                                  footerNote: e.target.value,
                                  footer: { ...footerCfg, copyrightText: e.target.value },
                                },
                              })
                            }
                          />
                        </div>

                        {/* Footer Links with Drag-and-Drop Reorder */}
                        <div className="space-y-2 border-t border-border/60 pt-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <Label className="text-xs font-semibold">Footer Links</Label>
                              <p className="text-[10px] text-muted-foreground">Drag grip handle to reorder</p>
                            </div>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                updateFooter({
                                  links: [
                                    ...footerCfg.links,
                                    {
                                      id: nextTreeNodeId("flnk"),
                                      label: "Contact",
                                      href: `/site/${site.slug}/#contact`,
                                    },
                                  ],
                                })
                              }
                            >
                              <Plus className="mr-1 h-3 w-3" /> Add Link
                            </Button>
                          </div>

                          {customPages.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 text-[10px]">
                              <span className="text-muted-foreground">Link page:</span>
                              {customPages.map((pg) => (
                                <button
                                  key={pg.id}
                                  type="button"
                                  onClick={() =>
                                    updateFooter({
                                      links: [
                                        ...footerCfg.links,
                                        {
                                          id: nextTreeNodeId(`flnk-${pg.id}`),
                                          label: pg.title,
                                          href: `/site/${site.slug}/${pg.slug}`,
                                        },
                                      ],
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-2 py-0.5 font-medium text-primary hover:bg-primary/10"
                                >
                                  <Link2 className="h-2.5 w-2.5" /> + {pg.title}
                                </button>
                              ))}
                            </div>
                          )}

                          <SortableLinkList
                            items={footerCfg.links}
                            slug={site.slug}
                            onChange={(nextLinks) => updateFooter({ links: nextLinks })}
                          />
                        </div>

                        {/* Footer Social Media Icons (YouTube, Instagram, Facebook, X, Snapchat) */}
                        <div className="space-y-2.5 border-t border-border/60 pt-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <Label className="text-xs font-semibold">
                                Footer Social Links ({footerCfg.socialLinks?.length ?? 0})
                              </Label>
                              <p className="text-[10px] text-muted-foreground">
                                Official brand icons shown exclusively in the footer
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                              <Button
                                key={opt.id}
                                type="button"
                                size="xs"
                                variant="outline"
                                className="h-7 gap-1.5 px-2 text-[11px]"
                                onClick={() => {
                                  const existing = footerCfg.socialLinks ?? [];
                                  updateFooter({
                                    socialLinks: [
                                      ...existing,
                                      {
                                        id: nextTreeNodeId("fsoc"),
                                        platform: opt.id,
                                        url: opt.placeholder,
                                      },
                                    ],
                                  });
                                }}
                              >
                                <SocialBrandIcon platform={opt.id} className="h-3.5 w-3.5" />
                                + {opt.label}
                              </Button>
                            ))}
                          </div>

                          {(footerCfg.socialLinks ?? []).map((soc, idx) => (
                            <div
                              key={soc.id}
                              className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/20 p-2"
                            >
                              <div
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-background"
                                style={{ color: site.theme.primaryColor || "#2563eb" }}
                              >
                                <SocialBrandIcon platform={soc.platform} className="h-4 w-4" />
                              </div>
                              <select
                                value={soc.platform}
                                onChange={(e) => {
                                  const next = [...(footerCfg.socialLinks ?? [])];
                                  next[idx] = { ...soc, platform: e.target.value as SocialPlatformId };
                                  updateFooter({ socialLinks: next });
                                }}
                                className="h-7 rounded border border-border bg-background px-1.5 text-xs"
                              >
                                {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                                  <option key={opt.id} value={opt.id}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              <Input
                                value={soc.url}
                                placeholder="https://..."
                                className="h-7 flex-1 text-xs"
                                onChange={(e) => {
                                  const next = [...(footerCfg.socialLinks ?? [])];
                                  next[idx] = { ...soc, url: e.target.value };
                                  updateFooter({ socialLinks: next });
                                }}
                              />
                              <Button
                                type="button"
                                size="icon-xs"
                                variant="ghost"
                                onClick={() =>
                                  updateFooter({
                                    socialLinks: (footerCfg.socialLinks ?? []).filter((_, i) => i !== idx),
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            </div>
                          ))}
                        </div>

                        {/* Footer Images (Unsplash Stock / ImageKit) */}
                        <div className="space-y-2 border-t border-border/60 pt-3">
                          <Label className="text-xs font-semibold">
                            Footer Highlight Images ({footerCfg.images.length})
                          </Label>
                          <MediaUploader
                            category="gallery"
                            label="Add Unsplash or ImageKit image"
                            onUploaded={(asset) =>
                              updateFooter({
                                images: [
                                  ...footerCfg.images,
                                  { url: asset.url, caption: asset.fileName },
                                ],
                              })
                            }
                          />
                          {footerCfg.images.map((img, idx) => (
                            <div key={idx} className="flex items-center gap-2 rounded-lg border border-border/60 p-1.5">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={img.url} alt="" className="h-9 w-12 rounded object-cover" />
                              <Input
                                placeholder="Caption"
                                value={img.caption ?? ""}
                                onChange={(e) =>
                                  updateFooter({
                                    images: footerCfg.images.map((it, i) =>
                                      i === idx ? { ...it, caption: e.target.value } : it
                                    ),
                                  })
                                }
                              />
                              <Button
                                type="button"
                                size="icon-xs"
                                variant="ghost"
                                onClick={() =>
                                  updateFooter({
                                    images: footerCfg.images.filter((_, i) => i !== idx),
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </TabsContent>

                {/* TAB 4: WORDPRESS TEMPLATES */}
                <TabsContent value="templates" className="mt-4 space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Pick a curated template preset and customize its layers freely.
                  </p>
                  <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
                    {WEBSITE_TEMPLATES.map((tpl) => {
                      const isActive = site.templateId === tpl.id;
                      return (
                        <div
                          key={tpl.id}
                          className={`overflow-hidden rounded-xl border transition ${
                            isActive ? "border-blue-500 ring-2 ring-blue-500/20" : "border-border/70"
                          }`}
                        >
                          <div className="relative h-28 w-full overflow-hidden">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={tpl.thumbnailUrl} alt={tpl.name} className="h-full w-full object-cover" />
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
                            <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between gap-2 text-white">
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                                  {tpl.category}
                                </p>
                                <p className="text-xs font-bold leading-tight">{tpl.name}</p>
                              </div>
                              <span
                                className="h-4 w-4 shrink-0 rounded-full ring-2 ring-white/70"
                                style={{ backgroundColor: tpl.primaryColor }}
                              />
                            </div>
                          </div>
                          <div className="space-y-2.5 p-3">
                            <p className="text-[11px] leading-4 text-muted-foreground">{tpl.tagline}</p>
                            <Button
                              type="button"
                              size="xs"
                              variant={isActive ? "secondary" : "default"}
                              className="w-full"
                              onClick={() => handleApplyTemplate(tpl)}
                            >
                              {isActive ? (
                                <>
                                  <Check className="mr-1 h-3 w-3" /> Active Template
                                </>
                              ) : (
                                "Apply Template"
                              )}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </TabsContent>

                {/* TAB 5: GLOBAL THEME & SEO */}
                <TabsContent value="theme" className="mt-4 space-y-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                    <Palette className="h-3.5 w-3.5" /> Global Style & SEO
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Public URL Slug</Label>
                    <Input
                      value={site.slug}
                      onChange={(e) => setSite({ ...site, slug: e.target.value.toLowerCase() })}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Brand Accent (Also used in Invoice PDFs)</Label>
                      <ColorPickerField
                        value={site.theme.primaryColor}
                        onChange={(hex) => setSite({ ...site, theme: { ...site.theme, primaryColor: hex } })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Default Theme Mode</Label>
                      <Select
                        value={site.theme.mode}
                        onValueChange={(v) =>
                          v && setSite({ ...site, theme: { ...site.theme, mode: v as "light" | "dark" } })
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="light">Light Default</SelectItem>
                          <SelectItem value="dark">Dark Default</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Typography</Label>
                    <Select
                      value={site.theme.fontStyle}
                      onValueChange={(v) =>
                        v &&
                        setSite({
                          ...site,
                          theme: { ...site.theme, fontStyle: v as "modern" | "editorial" | "minimal" },
                        })
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="modern">Modern Sans</SelectItem>
                        <SelectItem value="editorial">Editorial Serif</SelectItem>
                        <SelectItem value="minimal">Minimal Tight</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Business Display Name</Label>
                    <Input
                      value={site.branding.businessName}
                      onChange={(e) =>
                        setSite({ ...site, branding: { ...site.branding, businessName: e.target.value } })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Logo (ImageKit or Unsplash)</Label>
                    <MediaUploader
                      category="logo"
                      value={site.branding.logoUrl}
                      onUploaded={(asset) =>
                        setSite({ ...site, branding: { ...site.branding, logoUrl: asset.url } })
                      }
                      onRemove={() => setSite({ ...site, branding: { ...site.branding, logoUrl: "" } })}
                    />
                  </div>
                </TabsContent>
              </Tabs>
              )}
            </Card>

            {/* Right Live Interactive Canvas */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-3 sm:p-4 xl:sticky xl:top-18">
              <div className="mb-2.5 flex items-center justify-between px-1 text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
                  <span className="ml-2 font-mono text-[11px]">{process.env.NEXT_PUBLIC_SITE_URL}{previewTargetUrl}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                  <MousePointerClick className="h-3 w-3 text-primary" />
                  {activeCustomPage ? activeCustomPage.title : selectedNode?.label || selectedBlock}
                </span>
              </div>

              <div
                className={`mx-auto max-h-[80vh] overflow-y-auto rounded-xl border border-border bg-background shadow-2xl transition-all duration-300 ${
                  viewport === "mobile"
                    ? "w-full max-w-[390px]"
                    : viewport === "tablet"
                      ? "w-full max-w-[768px]"
                      : "w-full"
                }`}
              >
                <StorefrontRenderer
                  isPreviewMode
                  selectedBlock={selectedBlock}
                  onSelectBlock={handleCanvasSelectBlock}
                  onMoveBlock={handleMoveLayer}
                  onDuplicateBlock={handleDuplicateLayer}
                  onDeleteBlock={handleDeleteLayer}
                  onInlineUpdateWidget={handleInlineUpdateWidget}
                  onUpdateNavbar={updateNavbar}
                  onPreviewModeChange={(nextMode) =>
                    setSite({ ...site, theme: { ...site.theme, mode: nextMode } })
                  }
                  treeOverride={
                    activeCustomPage && activeCustomPage.pageMode !== "CUSTOM_HTML" ? tree : undefined
                  }
                  customHtmlOverride={
                    activeCustomPage?.pageMode === "CUSTOM_HTML"
                      ? (activeCustomPage.customHtml ?? "")
                      : undefined
                  }
                  site={{
                    slug: site.slug,
                    templateId: site.templateId,
                    industry: businessMeta.industry,
                    currency: businessMeta.currency,
                    theme: site.theme,
                    branding: site.branding,
                    sections: site.sections,
                    services,
                    courses,
                  }}
                />
              </div>
            </div>
          </div>

          <DragOverlay>
            {activeDragLabel ? (
              <div className="rounded-full border border-blue-400 bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-2xl">
                {activeDragLabel}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* New Custom Page Dialog */}
      <Dialog open={newPageOpen} onOpenChange={setNewPageOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Website Page</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateNewPage} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Page Title *</Label>
              <Input
                required
                placeholder="e.g. Membership Plans, Trainers, About Us"
                value={newPageTitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewPageTitle(val);
                  setNewPageSlug(
                    val
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-|-$/g, "")
                  );
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Page URL Slug *</Label>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="shrink-0">/site/{site.slug}/</span>
                <Input
                  required
                  value={newPageSlug}
                  onChange={(e) => setNewPageSlug(e.target.value.toLowerCase())}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Page Type</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={newPageMode === "BLOCKS" ? "default" : "outline"}
                  onClick={() => setNewPageMode("BLOCKS")}
                >
                  Visual Blocks
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={newPageMode === "CUSTOM_HTML" ? "default" : "outline"}
                  onClick={() => setNewPageMode("CUSTOM_HTML")}
                >
                  <Code2 className="mr-1.5 h-3.5 w-3.5" /> Custom HTML (Starter+)
                </Button>
              </div>
              {newPageMode === "CUSTOM_HTML" && !siteEntitlements.customHtmlEnabled && (
                <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-700 dark:text-amber-300">
                  Custom HTML pages require the Starter plan or higher. Upgrade in Settings → Billing.
                </p>
              )}
            </div>

            {newPageMode === "CUSTOM_HTML" && (
              <div className="space-y-1.5">
                <Label>Initial HTML Code (optional)</Label>
                <HtmlCodeEditor
                  value={newPageHtml}
                  height="160px"
                  onChange={setNewPageHtml}
                  placeholder={"<section style='padding: 32px;'>\n  <h1>Custom Page</h1>\n</section>"}
                />
              </div>
            )}

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={linkPageInNavbar}
                onChange={(e) => setLinkPageInNavbar(e.target.checked)}
              />
              Automatically add link to top website navbar
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setNewPageOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Page
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Custom Domains Dialog */}
      <Dialog open={domainsOpen} onOpenChange={setDomainsOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Custom Domains & Website URL</DialogTitle>
          </DialogHeader>
          <CustomDomainsPanel
            currentSlug={site.slug}
            onSlugSaved={(nextSlug) => setSite((prev) => (prev ? { ...prev, slug: nextSlug } : prev))}
          />
        </DialogContent>
      </Dialog>

      {/* Customer Website Reviews Dialog */}
      <Dialog open={reviewsOpen} onOpenChange={setReviewsOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Customer Website Reviews</DialogTitle>
          </DialogHeader>
          <WebsiteReviewsPanel />
        </DialogContent>
      </Dialog>

      {/* Website Payments (UPI, QR, Razorpay) Dialog */}
      <Dialog open={paymentsOpen} onOpenChange={setPaymentsOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Website Payment Methods (UPI / QR / Razorpay)</DialogTitle>
          </DialogHeader>
          <WebsitePaymentsPanel />
        </DialogContent>
      </Dialog>

      {/* Pro Gemini AI Website Builder Dialog */}
      <AiWebsiteBuilderDialog
        open={aiBuilderOpen}
        onOpenChange={setAiBuilderOpen}
        currentTree={tree}
        onApplyLayoutTree={(nextTree) => updateTree(nextTree)}
      />

      {/* Starter+ Website HTML Import / Export Dialog */}
      <WebsiteHtmlDialog
        open={htmlDialogOpen}
        onOpenChange={setHtmlDialogOpen}
        customHtmlEnabled={siteEntitlements.customHtmlEnabled}
        planId={siteEntitlements.planId}
        site={{
          slug: site.slug,
          templateId: site.templateId,
          industry: businessMeta.industry,
          currency: businessMeta.currency,
          theme: site.theme,
          branding: site.branding,
          sections: site.sections,
          services,
          courses,
        }}
        activeTree={tree}
        activePageId={activePageId}
        activePageTitle={activeCustomPage ? activeCustomPage.title : "Home Page"}
        activeCustomPage={activeCustomPage ?? undefined}
        onImportIntoCurrentTree={(nextTree) => updateTree(nextTree)}
        onPageSaved={async (savedPage, addToNav, isUpdate) => {
          setCustomPages((prev) =>
            isUpdate
              ? prev.map((p) => (p.id === savedPage.id ? (savedPage as CustomPageDoc) : p))
              : [...prev, savedPage as CustomPageDoc]
          );
          if (!isUpdate && addToNav && site) {
            const navbar = site.sections.navbar ?? DEFAULT_NAVBAR;
            const updatedNav: NavbarConfig = {
              ...navbar,
              links: [
                ...navbar.links,
                {
                  id: nextTreeNodeId("nav"),
                  label: savedPage.title,
                  href: `/site/${site.slug}/${savedPage.slug}`,
                },
              ],
            };
            const siteRes = await apiFetch<{ website: WebsiteDoc }>("/api/website", {
              method: "PATCH",
              body: JSON.stringify({
                sections: { ...site.sections, navbar: updatedNav },
              }),
            });
            setSite(siteRes.website);
          }
          setActivePageId(savedPage.id);
          setAutosaveStatus("saved");
        }}
      />

      <ConfirmAlertDialog
        open={Boolean(deletePageTarget)}
        onOpenChange={(open) => {
          if (!open) setDeletePageTarget(null);
        }}
        title="Delete Website Page?"
        description={
          deletePageTarget
            ? `Delete page "${deletePageTarget.title}"? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Page"
        loading={deletingPage}
        onConfirm={confirmDeleteCustomPage}
      />
    </div>
  );
}
