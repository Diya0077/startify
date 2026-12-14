import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { buildDefaultLayoutTree, getLayoutTreeForCustomPage } from "@/lib/constants/elementor-tree";
import {
  exportPageToHtmlDocument,
  extractHtmlTitle,
  importHtmlIntoLayoutTree,
  sanitizeCustomPageHtml,
} from "@/lib/website-html";
import { connectDB } from "@/server/db/mongoose";
import { Website, WebsitePage } from "@/server/models";
import { requireTenantContext } from "@/server/auth/tenant";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { assertPlanLimit } from "@/server/services/entitlement.service";
import { createWebsitePage, getWebsiteForViewerBySlug, updateWebsitePage } from "@/server/services/website.service";

const importHtmlBodySchema = z.object({
  mode: z.enum(["create_custom_html_page", "update_custom_html_page", "import_into_blocks"]),
  html: z.string().min(1, "HTML content is required").max(200000),
  title: z.string().trim().max(120).optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .min(1)
    .max(60)
    .optional(),
  pageId: z.string().optional(),
  isPublished: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("website:read");
    await assertPlanLimit(ctx.businessId, "custom_html");
    await connectDB();

    const pageId = request.nextUrl.searchParams.get("pageId") || "HOME";
    const website = await Website.findOne({ businessId: new Types.ObjectId(ctx.businessId) })
      .select("slug")
      .lean();
    if (!website) {
      throw new AppError("NOT_FOUND", "Website not found.", 404);
    }

    const viewerSite = await getWebsiteForViewerBySlug(website.slug, ctx.userId);
    if (viewerSite.kind !== "READY") {
      throw new AppError("NOT_FOUND", "Website not found.", 404);
    }

    if (pageId === "HOME") {
      const tree =
        viewerSite.site.sections.layoutTree?.rootId && viewerSite.site.sections.layoutTree?.nodes
          ? viewerSite.site.sections.layoutTree
          : buildDefaultLayoutTree(viewerSite.site.sections);
      const html = exportPageToHtmlDocument({
        site: viewerSite.site,
        tree,
        pageTitle: "Home",
        pageMode: "BLOCKS",
      });
      return ok(
        {
          html,
          pageTitle: "Home",
          filename: `${website.slug}-home.html`,
        },
        200,
        requestId
      );
    }

    if (!Types.ObjectId.isValid(pageId)) {
      throw new AppError("INVALID_ID", "Invalid page ID.", 400);
    }
    const page = await WebsitePage.findOne({
      _id: new Types.ObjectId(pageId),
      businessId: new Types.ObjectId(ctx.businessId),
    }).lean();
    if (!page) {
      throw new AppError("NOT_FOUND", "Website page not found.", 404);
    }

    const tree = getLayoutTreeForCustomPage({
      title: page.title,
      blocks: (page.blocks ?? []).map((b, idx) => ({
        id: (b.data && typeof b.data.blockId === "string" && b.data.blockId) || `blk-${idx}`,
        type: b.type,
        heading: b.heading,
        body: b.body,
        data: (b.data ?? {}) as Record<string, unknown>,
      })),
    });

    const html = exportPageToHtmlDocument({
      site: viewerSite.site,
      tree,
      pageTitle: page.title,
      pageMode: page.pageMode ?? "BLOCKS",
      customHtml: page.customHtml ?? undefined,
    });

    return ok(
      {
        html,
        pageTitle: page.title,
        filename: `${website.slug}-${page.slug}.html`,
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/website/html", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    await assertPlanLimit(ctx.businessId, "custom_html");

    const raw = await request.json();
    const parsed = importHtmlBodySchema.parse(raw);

    if (parsed.mode === "import_into_blocks") {
      const extractedTitle = parsed.title || extractHtmlTitle(parsed.html) || "Imported HTML Section";
      const layoutTree = importHtmlIntoLayoutTree(parsed.html, extractedTitle);
      return ok({ layoutTree, sanitizedHtml: sanitizeCustomPageHtml(parsed.html) }, 200, requestId);
    }

    const website = await Website.findOne({ businessId: new Types.ObjectId(ctx.businessId) })
      .select("slug")
      .lean();

    if (parsed.mode === "update_custom_html_page") {
      if (!parsed.pageId) {
        throw new AppError("INVALID_INPUT", "pageId is required when updating an existing custom HTML page.", 400);
      }
      const page = await updateWebsitePage(ctx.businessId, ctx.userId, parsed.pageId, {
        pageMode: "CUSTOM_HTML",
        customHtml: parsed.html,
        ...(parsed.title ? { title: parsed.title } : {}),
      });
      if (website?.slug) revalidatePath(`/site/${website.slug}`, "layout");
      return ok({ page }, 200, requestId);
    }

    const title = parsed.title?.trim() || extractHtmlTitle(parsed.html) || "Custom HTML Page";
    const slug =
      parsed.slug ||
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 60) ||
      `custom-page-${Date.now().toString(36)}`;

    const page = await createWebsitePage(ctx.businessId, ctx.userId, {
      title,
      slug,
      isPublished: parsed.isPublished,
      pageMode: "CUSTOM_HTML",
      customHtml: parsed.html,
      blocks: [],
    });

    if (website?.slug) revalidatePath(`/site/${website.slug}`, "layout");
    return ok({ page }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/html", requestId);
  }
}
