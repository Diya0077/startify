import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import { Business, Course, Membership, Service, Website, WebsitePage } from "@/server/models";
import { AppError } from "@/server/security/http";
import type { LayoutTree } from "@/lib/constants/elementor-tree";
import { sanitizeCustomPageHtml } from "@/lib/website-html";
import { assertPlanLimit, getBusinessEntitlements } from "./entitlement.service";
import { recordAuditLog } from "./audit.service";

/** Converts Mongoose `.lean()` subdocuments (including nested BSON ObjectIds) into plain JSON-safe objects for Next.js RSC props. */
function toPlainJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

async function sanitizeHtmlWidgetsInLayoutTree(
  businessId: string,
  layoutTree: Record<string, unknown>
): Promise<LayoutTree> {
  const nodesRaw =
    layoutTree.nodes && typeof layoutTree.nodes === "object"
      ? (layoutTree.nodes as Record<string, Record<string, unknown>>)
      : null;
  if (!nodesRaw) return layoutTree as unknown as LayoutTree;

  let containsHtmlWidget = false;
  for (const node of Object.values(nodesRaw)) {
    if (node?.kind === "widget" && node?.widgetType === "html") {
      containsHtmlWidget = true;
      break;
    }
  }

  if (containsHtmlWidget) {
    await assertPlanLimit(businessId, "custom_html");
    for (const node of Object.values(nodesRaw)) {
      if (node?.kind === "widget" && node?.widgetType === "html" && node.settings && typeof node.settings === "object") {
        const settings = node.settings as Record<string, unknown>;
        if (typeof settings.body === "string") {
          settings.body = sanitizeCustomPageHtml(settings.body);
        }
      }
    }
  }

  return layoutTree as unknown as LayoutTree;
}

export async function getWorkspaceWebsite(businessId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const [website, business, ent] = await Promise.all([
    Website.findOne({ businessId: bId }).lean(),
    Business.findById(bId).select("name slug industry").lean(),
    getBusinessEntitlements(businessId),
  ]);

  if (!website) {
    throw new AppError("NOT_FOUND", "Website configuration not found.", 404);
  }

  return {
    website: { ...website, id: website._id.toString() },
    business,
    entitlements: {
      planId: ent.planId,
      customHtmlEnabled: ent.entitlements.customHtmlEnabled,
      aiEnabled: ent.entitlements.aiEnabled,
    },
  };
}

export async function updateWorkspaceWebsite(
  businessId: string,
  actorId: string,
  updates: Record<string, unknown>
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const website = await Website.findOne({ businessId: bId });
  if (!website) {
    throw new AppError("NOT_FOUND", "Website configuration not found.", 404);
  }

  if (typeof updates.slug === "string" && updates.slug !== website.slug) {
    const cleanSlug = updates.slug.trim().toLowerCase();
    const conflict = await Website.exists({ slug: cleanSlug, _id: { $ne: website._id } });
    if (conflict) {
      throw new AppError("SLUG_TAKEN", "This public site URL slug is already taken.", 409);
    }
    website.slug = cleanSlug;
  }

  if (typeof updates.templateId === "string") website.templateId = updates.templateId;
  if (updates.theme && typeof updates.theme === "object") {
    website.theme = { ...website.theme, ...(updates.theme as Record<string, unknown>) } as typeof website.theme;
  }
  if (updates.branding && typeof updates.branding === "object") {
    website.branding = {
      ...website.branding,
      ...(updates.branding as Record<string, unknown>),
    } as typeof website.branding;
  }
  if (updates.sections && typeof updates.sections === "object") {
    const sec = updates.sections as Record<string, unknown>;
    if (sec.navbar && typeof sec.navbar === "object") {
      website.sections.navbar = {
        ...(website.sections.navbar ?? {}),
        ...(sec.navbar as Record<string, unknown>),
      } as typeof website.sections.navbar;
      website.markModified("sections.navbar");
    }
    if (sec.hero) website.sections.hero = sec.hero as typeof website.sections.hero;
    if (sec.about) website.sections.about = sec.about as typeof website.sections.about;
    if (typeof sec.servicesTitle === "string") website.sections.servicesTitle = sec.servicesTitle;
    if (typeof sec.servicesSubtitle === "string") website.sections.servicesSubtitle = sec.servicesSubtitle;
    if (typeof sec.footerNote === "string") website.sections.footerNote = sec.footerNote;
    if (typeof sec.whatsappPrefillText === "string") {
      website.sections.whatsappPrefillText = sec.whatsappPrefillText;
    }
    if (sec.footer && typeof sec.footer === "object") {
      website.sections.footer = {
        ...(website.sections.footer ?? {}),
        ...(sec.footer as Record<string, unknown>),
      } as typeof website.sections.footer;
      website.markModified("sections.footer");
    }
    if (sec.layoutTree && typeof sec.layoutTree === "object") {
      website.sections.layoutTree = await sanitizeHtmlWidgetsInLayoutTree(
        businessId,
        sec.layoutTree as Record<string, unknown>
      );
      website.markModified("sections.layoutTree");
    }
    if (Array.isArray(sec.customBlocks)) {
      website.sections.customBlocks = sec.customBlocks as typeof website.sections.customBlocks;
    }
    if (Array.isArray(sec.gallery)) website.sections.gallery = sec.gallery as typeof website.sections.gallery;
    if (Array.isArray(sec.testimonials)) {
      website.sections.testimonials = sec.testimonials as typeof website.sections.testimonials;
    }
    if (Array.isArray(sec.faqs)) website.sections.faqs = sec.faqs as typeof website.sections.faqs;
    if (typeof sec.showServices === "boolean") website.sections.showServices = sec.showServices;
    if (typeof sec.showPricing === "boolean") website.sections.showPricing = sec.showPricing;
    if (typeof sec.showGallery === "boolean") website.sections.showGallery = sec.showGallery;
    if (typeof sec.showTestimonials === "boolean") {
      website.sections.showTestimonials = sec.showTestimonials;
    }
    if (typeof sec.showFaqs === "boolean") website.sections.showFaqs = sec.showFaqs;
    if (typeof sec.showMap === "boolean") website.sections.showMap = sec.showMap;
    if (typeof sec.showContactForm === "boolean") website.sections.showContactForm = sec.showContactForm;
    if (Array.isArray(sec.sectionOrder)) {
      website.sections.sectionOrder = sec.sectionOrder as string[];
    }
  }
  if (updates.seo && typeof updates.seo === "object") {
    website.seo = { ...website.seo, ...(updates.seo as Record<string, unknown>) } as typeof website.seo;
  }

  await website.save();
  await recordAuditLog({
    businessId,
    actorId,
    action: "WEBSITE_UPDATED",
    resourceType: "Website",
    resourceId: website._id.toString(),
  });

  return { ...website.toObject(), id: website._id.toString() };
}

export async function setWebsitePublicationStatus(
  businessId: string,
  actorId: string,
  status: "PUBLISHED" | "DRAFT"
) {
  await connectDB();
  const website = await Website.findOneAndUpdate(
    { businessId: new Types.ObjectId(businessId) },
    {
      $set: {
        status,
        ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
      },
    },
    { returnDocument: "after" }
  ).lean();

  if (!website) {
    throw new AppError("NOT_FOUND", "Website not found.", 404);
  }

  await recordAuditLog({
    businessId,
    actorId,
    action: status === "PUBLISHED" ? "WEBSITE_PUBLISHED" : "WEBSITE_UNPUBLISHED",
    resourceType: "Website",
    resourceId: website._id.toString(),
  });

  return { ...website, id: website._id.toString() };
}

/**
 * Strictly public projection for /site/[slug] — never exposes private business internals.
 */
export async function getWebsiteForViewerBySlug(slug: string, viewerUserId?: string) {
  await connectDB();
  const cleanSlug = slug.trim().toLowerCase();
  const website = await Website.findOne({ slug: cleanSlug })
    .select("businessId slug templateId theme branding sections seo status publishedAt")
    .lean();

  if (!website) return { kind: "NOT_FOUND" as const };

  let isMember = false;
  if (viewerUserId && Types.ObjectId.isValid(viewerUserId)) {
    const member = await Membership.exists({
      userId: new Types.ObjectId(viewerUserId),
      businessId: website.businessId,
      invitationStatus: "ACTIVE",
    });
    isMember = Boolean(member);
  }

  if (website.status !== "PUBLISHED" && !isMember) {
    return {
      kind: "UNPUBLISHED" as const,
      businessName: website.branding.businessName,
      slug: website.slug,
    };
  }

  const [services, courses, business] = await Promise.all([
    website.sections.showServices
      ? Service.find({ businessId: website.businessId, isAvailable: true })
          .select(
            "name description priceMinor pricingType billingInterval durationMinutes category image level instructorName highlights curriculum pricingTiers"
          )
          .sort({ category: 1, name: 1 })
          .limit(30)
          .lean()
      : Promise.resolve([]),
    Course.find({ businessId: website.businessId, status: "PUBLISHED" })
      .select(
        "title slug subtitle description thumbnailUrl instructorName priceMinor discountedPriceMinor currency durationText level category totalLessons"
      )
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
    Business.findById(website.businessId)
      .select("industry currency timezone")
      .lean(),
  ]);

  return {
    kind: "READY" as const,
    isDraftPreview: website.status !== "PUBLISHED",
    site: toPlainJson({
      businessId: website.businessId.toString(),
      slug: website.slug,
      templateId: website.templateId,
      theme: website.theme,
      branding: website.branding,
      sections: website.sections,
      seo: website.seo,
      publishedAt: website.publishedAt,
      currency: business?.currency ?? "INR",
      industry: business?.industry ?? "SALON",
      services: services.map((s) => ({
        id: s._id.toString(),
        name: s.name,
        description: s.description,
        priceMinor: s.priceMinor,
        pricingType: s.pricingType ?? "ONE_TIME",
        billingInterval: s.billingInterval,
        durationMinutes: s.durationMinutes,
        category: s.category,
        image: s.image,
        level: s.level,
        instructorName: s.instructorName,
        highlights: s.highlights ?? [],
        curriculum: s.curriculum ?? [],
        pricingTiers: s.pricingTiers ?? [],
      })),
      courses: courses.map((c) => ({
        id: c._id.toString(),
        slug: c.slug,
        title: c.title,
        subtitle: c.subtitle,
        description: c.description,
        thumbnailUrl: c.thumbnailUrl,
        instructorName: c.instructorName,
        priceMinor: c.priceMinor,
        discountedPriceMinor: c.discountedPriceMinor,
        currency: c.currency || business?.currency || "INR",
        durationText: c.durationText,
        level: c.level,
        category: c.category,
        totalLessons: c.totalLessons ?? 0,
      })),
    }),
  };
}

export async function getPublicServiceDetail(
  slug: string,
  serviceId: string,
  viewerUserId?: string
) {
  const siteRes = await getWebsiteForViewerBySlug(slug, viewerUserId);
  if (siteRes.kind !== "READY") {
    return siteRes;
  }

  if (!Types.ObjectId.isValid(serviceId)) {
    return { kind: "NOT_FOUND" as const };
  }

  const serviceDoc = await Service.findOne({
    _id: new Types.ObjectId(serviceId),
    businessId: new Types.ObjectId(siteRes.site.businessId),
  })
    .populate("assignedStaffIds", "name roleTitle avatar bio")
    .lean();

  if (!serviceDoc || (!serviceDoc.isAvailable && !siteRes.isDraftPreview)) {
    return { kind: "NOT_FOUND" as const };
  }

  return {
    kind: "READY" as const,
    isDraftPreview: siteRes.isDraftPreview,
    site: siteRes.site,
    service: toPlainJson({
      id: serviceDoc._id.toString(),
      name: serviceDoc.name,
      description: serviceDoc.description,
      priceMinor: serviceDoc.priceMinor,
      pricingType: serviceDoc.pricingType ?? "ONE_TIME",
      billingInterval: serviceDoc.billingInterval,
      durationMinutes: serviceDoc.durationMinutes,
      category: serviceDoc.category,
      image: serviceDoc.image,
      level: serviceDoc.level,
      instructorName: serviceDoc.instructorName,
      highlights: serviceDoc.highlights ?? [],
      curriculum: (serviceDoc.curriculum ?? []).map((c) => ({
        title: c.title,
        duration: c.duration,
        description: c.description,
      })),
      pricingTiers: (serviceDoc.pricingTiers ?? []).map((t) => ({
        name: t.name,
        priceMinor: t.priceMinor,
        billingType: t.billingType,
        interval: t.interval,
        badge: t.badge,
        features: t.features ?? [],
      })),
      taxRateBps: serviceDoc.taxRateBps ?? 1800,
      assignedStaff: Array.isArray(serviceDoc.assignedStaffIds)
        ? (serviceDoc.assignedStaffIds as unknown as Array<{
            _id: Types.ObjectId;
            name: string;
            roleTitle?: string;
            avatar?: string;
            bio?: string;
          }>).map((st) => ({
            id: st._id.toString(),
            name: st.name,
            roleTitle: st.roleTitle ?? "Specialist",
            avatar: st.avatar,
            bio: st.bio,
          }))
        : [],
    }),
  };
}
export async function getPublishedWebsiteBySlug(slug: string) {
  const res = await getWebsiteForViewerBySlug(slug);
  if (res.kind !== "READY") return null;
  return res.site;
}

export async function listWebsitePages(businessId: string) {
  await connectDB();
  const pages = await WebsitePage.find({ businessId: new Types.ObjectId(businessId) })
    .sort({ createdAt: 1 })
    .lean();
  return pages.map((p) => ({ ...p, id: p._id.toString() }));
}

export async function createWebsitePage(
  businessId: string,
  actorId: string,
  data: {
    title: string;
    slug: string;
    isPublished?: boolean;
    pageMode?: "BLOCKS" | "CUSTOM_HTML";
    customHtml?: string;
    blocks?: Array<{ id: string; type: string; heading?: string; body?: string; data?: Record<string, unknown> }>;
  }
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const website = await Website.findOne({ businessId: bId }).select("_id").lean();
  if (!website) {
    throw new AppError("NOT_FOUND", "Website not found.", 404);
  }

  const pageMode = data.pageMode === "CUSTOM_HTML" ? "CUSTOM_HTML" : "BLOCKS";
  let sanitizedCustomHtml: string | undefined;
  if (pageMode === "CUSTOM_HTML" || typeof data.customHtml === "string") {
    await assertPlanLimit(businessId, "custom_html");
    sanitizedCustomHtml = sanitizeCustomPageHtml(data.customHtml ?? "");
  }

  for (const blk of data.blocks ?? []) {
    if (blk.data?.layoutTree && typeof blk.data.layoutTree === "object") {
      blk.data.layoutTree = await sanitizeHtmlWidgetsInLayoutTree(
        businessId,
        blk.data.layoutTree as Record<string, unknown>
      );
    }
  }

  const cleanSlug = data.slug.trim().toLowerCase();
  const exists = await WebsitePage.exists({ websiteId: website._id, slug: cleanSlug });
  if (exists) {
    throw new AppError("SLUG_TAKEN", "A page with this URL slug already exists.", 409);
  }

  const page = await WebsitePage.create({
    businessId: bId,
    websiteId: website._id,
    title: data.title.trim(),
    slug: cleanSlug,
    isPublished: data.isPublished ?? true,
    pageMode,
    ...(sanitizedCustomHtml !== undefined ? { customHtml: sanitizedCustomHtml } : {}),
    blocks: (data.blocks ?? []).map((b) => ({
      type: b.type,
      heading: b.heading,
      body: b.body,
      data: { ...(b.data ?? {}), blockId: b.id },
    })),
  });

  await recordAuditLog({
    businessId,
    actorId,
    action: "WEBSITE_PAGE_CREATED",
    resourceType: "WebsitePage",
    resourceId: page._id.toString(),
  });

  return { ...page.toObject(), id: page._id.toString() };
}

export async function updateWebsitePage(
  businessId: string,
  actorId: string,
  pageId: string,
  updates: {
    title?: string;
    slug?: string;
    isPublished?: boolean;
    pageMode?: "BLOCKS" | "CUSTOM_HTML";
    customHtml?: string;
    blocks?: Array<{ id: string; type: string; heading?: string; body?: string; data?: Record<string, unknown> }>;
  }
) {
  await connectDB();
  if (!Types.ObjectId.isValid(pageId)) {
    throw new AppError("INVALID_ID", "Invalid page ID.", 400);
  }

  const page = await WebsitePage.findOne({
    _id: new Types.ObjectId(pageId),
    businessId: new Types.ObjectId(businessId),
  });
  if (!page) {
    throw new AppError("NOT_FOUND", "Page not found.", 404);
  }

  if (typeof updates.slug === "string" && updates.slug.trim().toLowerCase() !== page.slug) {
    const cleanSlug = updates.slug.trim().toLowerCase();
    const conflict = await WebsitePage.exists({
      websiteId: page.websiteId,
      slug: cleanSlug,
      _id: { $ne: page._id },
    });
    if (conflict) {
      throw new AppError("SLUG_TAKEN", "Another page already uses this slug.", 409);
    }
    page.slug = cleanSlug;
  }

  if (typeof updates.title === "string") page.title = updates.title.trim();
  if (typeof updates.isPublished === "boolean") page.isPublished = updates.isPublished;
  if (updates.pageMode === "CUSTOM_HTML" || typeof updates.customHtml === "string") {
    await assertPlanLimit(businessId, "custom_html");
  }
  if (updates.pageMode) {
    page.pageMode = updates.pageMode;
  }
  if (typeof updates.customHtml === "string") {
    page.customHtml = sanitizeCustomPageHtml(updates.customHtml);
  }
  if (Array.isArray(updates.blocks)) {
    for (const blk of updates.blocks) {
      if (blk.data?.layoutTree && typeof blk.data.layoutTree === "object") {
        blk.data.layoutTree = await sanitizeHtmlWidgetsInLayoutTree(
          businessId,
          blk.data.layoutTree as Record<string, unknown>
        );
      }
    }
    page.blocks = updates.blocks.map((b) => ({
      type: b.type,
      heading: b.heading,
      body: b.body,
      data: { ...(b.data ?? {}), blockId: b.id },
    }));
  }

  await page.save();
  await recordAuditLog({
    businessId,
    actorId,
    action: "WEBSITE_PAGE_UPDATED",
    resourceType: "WebsitePage",
    resourceId: page._id.toString(),
  });

  return { ...page.toObject(), id: page._id.toString() };
}

export async function deleteWebsitePage(businessId: string, actorId: string, pageId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(pageId)) {
    throw new AppError("INVALID_ID", "Invalid page ID.", 400);
  }
  const deleted = await WebsitePage.findOneAndDelete({
    _id: new Types.ObjectId(pageId),
    businessId: new Types.ObjectId(businessId),
  }).lean();
  if (!deleted) {
    throw new AppError("NOT_FOUND", "Page not found.", 404);
  }
  await recordAuditLog({
    businessId,
    actorId,
    action: "WEBSITE_PAGE_DELETED",
    resourceType: "WebsitePage",
    resourceId: pageId,
  });
  return { deleted: true };
}

export async function getPublicCustomPageBySlug(
  siteSlug: string,
  pageSlug: string,
  viewerUserId?: string
) {
  const siteRes = await getWebsiteForViewerBySlug(siteSlug, viewerUserId);
  if (siteRes.kind !== "READY") {
    return siteRes;
  }

  const cleanPageSlug = pageSlug.trim().toLowerCase();
  const page = await WebsitePage.findOne({
    businessId: new Types.ObjectId(siteRes.site.businessId),
    slug: cleanPageSlug,
  }).lean();

  if (!page || (!page.isPublished && !siteRes.isDraftPreview)) {
    return { kind: "NOT_FOUND" as const };
  }

  return {
    kind: "READY" as const,
    isDraftPreview: siteRes.isDraftPreview,
    site: siteRes.site,
    page: toPlainJson({
      id: page._id.toString(),
      title: page.title,
      slug: page.slug,
      isPublished: page.isPublished,
      pageMode: page.pageMode ?? "BLOCKS",
      customHtml: page.customHtml ?? "",
      blocks: (page.blocks ?? []).map((b, idx) => ({
        id:
          (b.data && typeof b.data.blockId === "string" && b.data.blockId) ||
          `blk-${idx}`,
        type: b.type,
        heading: b.heading,
        body: b.body,
        data: (b.data ?? {}) as Record<string, unknown>,
      })),
    }),
  };
}
