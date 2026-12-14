import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";
import { getIndustryConfig } from "@/lib/constants/industries";
import { WEBSITE_TEMPLATES } from "@/lib/constants/website-templates";
import { buildDefaultLayoutTree, nextTreeNodeId, resolveStorefrontHref, type LayoutTree } from "@/lib/constants/elementor-tree";
import { connectDB } from "@/server/db/mongoose";
import { Course, Service, Website, WebsitePage } from "@/server/models";
import { requireTenantContext } from "@/server/auth/tenant";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { seedSampleCoursesForBusiness } from "@/server/services/lms.service";

const applyTemplateSchema = z.object({
  templateId: z.string().min(1).max(80),
});

function buildLegalPageTree(title: string, htmlBody: string): LayoutTree {
  const hId = nextTreeNodeId("heading");
  const tId = nextTreeNodeId("text");
  return {
    schemaVersion: 2,
    rootId: "root",
    nodes: {
      root: {
        id: "root",
        kind: "container",
        label: `${title} Root`,
        settings: {
          display: "flex",
          flexDirection: "column",
          gridColumns: 1,
          gap: "md",
          padding: "none",
          justifyContent: "start",
          alignItems: "stretch",
          wrap: false,
        },
        children: [hId, tId],
      },
      [hId]: {
        id: hId,
        kind: "widget",
        widgetType: "heading",
        label: "Page Heading",
        settings: { heading: title, fontSize: "2xl", padding: "sm" },
      },
      [tId]: {
        id: tId,
        kind: "widget",
        widgetType: "text",
        label: "Page Content",
        settings: { body: htmlBody, padding: "sm" },
      },
    },
  };
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const body = await request.json();
    const { templateId } = applyTemplateSchema.parse(body);

    const tpl = WEBSITE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) {
      throw new AppError("NOT_FOUND", "Template preset not found.", 404);
    }

    await connectDB();
    const bId = new Types.ObjectId(ctx.businessId);
    const website = await Website.findOne({ businessId: bId });
    if (!website) {
      throw new AppError("NOT_FOUND", "Website configuration not found.", 404);
    }

    const hasCoursesPreset = Boolean(tpl.sampleCourses && tpl.sampleCourses.length > 0) || tpl.industryId === "COACHING";
    const tree = buildDefaultLayoutTree({
      sectionOrder: hasCoursesPreset
        ? ["hero", "courses", "about", "services", "gallery", "testimonials", "faqs", "contact"]
        : ["hero", "about", "services", "gallery", "testimonials", "faqs", "contact"],
      showServices: true,
      showCourses: hasCoursesPreset,
      showGallery: true,
      showTestimonials: true,
      showFaqs: true,
      showContactForm: true,
    });

    const pricingId = nextTreeNodeId("pricing");
    tree.nodes[pricingId] = {
      id: pricingId,
      kind: "widget",
      widgetType: "pricing",
      label: "Pricing Table",
      settings: {
        heading: "Plans & Pricing",
        pricingPlans: tpl.pricingPlans,
      },
    };
    const rootNode = tree.nodes[tree.rootId];
    if (rootNode?.kind === "container") {
      rootNode.children.splice(Math.min(3, rootNode.children.length), 0, pricingId);
    }

    website.templateId = tpl.id;
    website.theme = {
      primaryColor: tpl.primaryColor,
      mode: tpl.mode,
      fontStyle: tpl.fontStyle,
    };
    website.sections = {
      ...website.sections,
      navbar: {
        showLogo: true,
        showTagline: true,
        sticky: true,
        showThemeToggle: true,
        showWhatsappCta: true,
        showCta: true,
        ctaLabel: tpl.ctaLabel,
        ctaHref: "#contact",
        links: tpl.navbarLinks.map((lnk) => ({
          ...lnk,
          href: resolveStorefrontHref(lnk.href, website.slug),
        })),
      },
      hero: {
        headline: tpl.heroHeadline,
        subheadline: tpl.heroSubheadline,
        ctaText: tpl.heroCtaText,
        heroImageUrl: tpl.heroImageUrl,
      },
      about: {
        title: tpl.aboutTitle,
        body: tpl.aboutBody,
      },
      gallery: tpl.gallery,
      testimonials: tpl.testimonials,
      faqs: tpl.faqs,
      footer: {
        showLogo: true,
        tagline: website.branding.tagline || tpl.tagline,
        copyrightText: `© ${new Date().getFullYear()} ${website.branding.businessName}. All rights reserved.`,
        links: tpl.footerLinks.map((lnk) => ({
          ...lnk,
          href: resolveStorefrontHref(lnk.href, website.slug),
        })),
        images: [],
        socialLinks: tpl.footerSocials,
      },
      showServices: true,
      showPricing: true,
      showGallery: true,
      showTestimonials: true,
      showFaqs: true,
      showMap: true,
      showContactForm: true,
      layoutTree: tree,
    };
    website.markModified("sections");
    await website.save();

    // Ensure separate About, Terms & Conditions, and Privacy Policy pages exist
    const bName = website.branding.businessName;
    const standardPages = [
      {
        slug: "about",
        title: `About ${bName}`,
        html: `<p><strong>${tpl.aboutTitle}</strong></p><p>${tpl.aboutBody}</p><ul><li>Dedicated specialists & transparent pricing</li><li>Instant online booking & responsive support</li><li>Verified customer reviews & quality guarantee</li></ul>`,
      },
      {
        slug: "terms",
        title: "Terms & Conditions",
        html: `<p>Welcome to <strong>${bName}</strong>. By accessing our website, booking appointments, or purchasing programs, you agree to the following terms:</p><ul><li><strong>Service & Course Delivery:</strong> All bookings and courses are delivered as described on the respective service or program page via Startify Learn.</li><li><strong>Payments & Course Revenue Share:</strong> Paid course checkouts processed via Startify Checkout credit 80% net creator earnings to ${bName} and allocate a 20% Startify platform &amp; payment commission, subject to confirmed refund reversals within 7 business days.</li><li><strong>Account Security:</strong> Learners and clients are responsible for keeping their Startify login credentials secure.</li></ul>`,
      },
      {
        slug: "privacy",
        title: "Privacy Policy",
        html: `<p>At <strong>${bName}</strong>, we respect your privacy and protect your personal information.</p><ul><li><strong>Information Collected:</strong> Name, email, phone number, and booking or course enrollment records when submitted voluntarily.</li><li><strong>How We Use It:</strong> To deliver purchased courses, confirm appointments, and provide customer support.</li><li><strong>Data Protection:</strong> We never sell your personal information to third parties.</li></ul>`,
      },
    ];

    for (const pg of standardPages) {
      const existing = await WebsitePage.findOne({ websiteId: website._id, slug: pg.slug }).lean();
      if (!existing) {
        const pageTree = buildLegalPageTree(pg.title, pg.html);
        await WebsitePage.create({
          businessId: bId,
          websiteId: website._id,
          slug: pg.slug,
          title: pg.title,
          isPublished: true,
          blocks: [
            {
              type: "heading",
              heading: pg.title,
              data: { blockId: "tree-root", layoutTree: pageTree },
            },
          ],
        });
      }
    }

    if (tpl.sampleCourses && tpl.sampleCourses.length > 0) {
      await seedSampleCoursesForBusiness(ctx.businessId, tpl.sampleCourses);
    }

    // Ensure multiple realistic Services/Programs exist for the template industry (not just 1 dummy)
    const industryConfig = getIndustryConfig(tpl.industryId);
    const existingServices = await Service.find({ businessId: bId }).select("name").lean();
    const existingNames = new Set(existingServices.map((s) => s.name.trim().toLowerCase()));
    const servicesToInsert = industryConfig.defaultServices
      .filter((svc) => !existingNames.has(svc.name.trim().toLowerCase()))
      .map((svc) => ({
        businessId: bId,
        name: svc.name,
        category: svc.category,
        durationMinutes: svc.durationMinutes,
        priceMinor: svc.priceMinor,
        description: svc.description,
        image: svc.image || industryConfig.imageUrl,
        isAvailable: true,
        taxRateBps: 1800,
      }));
    if (servicesToInsert.length > 0) {
      await Service.insertMany(servicesToInsert);
    }

    const [pages, allServices, allCourses] = await Promise.all([
      WebsitePage.find({ businessId: bId }).sort({ createdAt: 1 }).lean(),
      Service.find({ businessId: bId }).sort({ createdAt: 1 }).lean(),
      Course.find({ businessId: bId, status: "PUBLISHED" }).sort({ createdAt: -1 }).lean(),
    ]);
    revalidatePath(`/site/${website.slug}`, "layout");

    return ok(
      {
        website: { ...website.toObject(), id: website._id.toString() },
        pages: pages.map((p) => ({ ...p, id: p._id.toString() })),
        services: allServices.map((s) => ({ ...s, id: s._id.toString() })),
        courses: allCourses.map((c) => ({ ...c, id: c._id.toString() })),
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/website/apply-template", requestId);
  }
}
