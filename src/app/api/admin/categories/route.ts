import { z } from "zod";
import { INDUSTRIES, INDUSTRY_IDS } from "@/lib/constants/industries";
import { getAuthenticatedSession } from "@/server/auth/session";
import { connectDB } from "@/server/db/mongoose";
import { Business, PlatformCategory } from "@/server/models";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";

const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(260).optional(),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex color")
    .optional(),
});

const patchCategorySchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean().optional(),
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(260).optional(),
});

async function requireAdmin() {
  const auth = await getAuthenticatedSession();
  if (!auth) throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
  if (!auth.user.isPlatformAdmin) {
    throw new AppError("FORBIDDEN", "Platform administrator access required.", 403);
  }
  return auth;
}

export async function GET() {
  const requestId = createRequestId();
  try {
    await requireAdmin();
    await connectDB();

    const [customDocs, countsAgg] = await Promise.all([
      PlatformCategory.find({}).sort({ createdAt: 1 }).lean(),
      Business.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$industry", count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(countsAgg.map((c) => [c._id, c.count]));
    const customMap = new Map(customDocs.map((c) => [c.slug, c]));

    const builtIn = INDUSTRY_IDS.map((id) => {
      const cfg = INDUSTRIES[id];
      const override = customMap.get(id);
      return {
        id: override ? override._id.toString() : `builtin-${id}`,
        slug: id,
        name: override?.name || cfg.name,
        description: override?.description || cfg.shortDescription,
        accentColor: override?.accentColor || cfg.defaultThemeAccent,
        isBuiltIn: true,
        isActive: override ? override.isActive : true,
        businessCount: countMap.get(id) ?? 0,
        defaultServiceCount: cfg.defaultServices.length,
        templateId: cfg.websiteTemplateId,
      };
    });

    const customOnly = customDocs
      .filter((c) => !INDUSTRY_IDS.includes(c.slug as (typeof INDUSTRY_IDS)[number]))
      .map((c) => ({
        id: c._id.toString(),
        slug: c.slug,
        name: c.name,
        description: c.description,
        accentColor: c.accentColor,
        isBuiltIn: false,
        isActive: c.isActive,
        businessCount: countMap.get(c.slug) ?? 0,
        defaultServiceCount: 0,
        templateId: null,
      }));

    return ok({ categories: [...builtIn, ...customOnly] }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/admin/categories", requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    await requireAdmin();
    const body = await request.json();
    const parsed = createCategorySchema.parse(body);

    const slug =
      parsed.name
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 48) || `CAT_${Date.now()}`;

    await connectDB();
    const exists = await PlatformCategory.exists({ slug });
    if (exists || INDUSTRY_IDS.includes(slug as (typeof INDUSTRY_IDS)[number])) {
      throw new AppError("CATEGORY_EXISTS", "A category with this name already exists.", 409);
    }

    const created = await PlatformCategory.create({
      slug,
      name: parsed.name,
      description: parsed.description ?? "",
      accentColor: parsed.accentColor ?? "#2563EB",
      isActive: true,
    });

    return ok({ category: { ...created.toObject(), id: created._id.toString() } }, 201, requestId);
  } catch (error) {
    return handleApiError(error, "/api/admin/categories", requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    await requireAdmin();
    const body = await request.json();
    const parsed = patchCategorySchema.parse(body);

    await connectDB();
    if (parsed.id.startsWith("builtin-")) {
      const slug = parsed.id.replace(/^builtin-/, "") as (typeof INDUSTRY_IDS)[number];
      const cfg = INDUSTRIES[slug];
      if (!cfg) throw new AppError("NOT_FOUND", "Category not found.", 404);
      const doc = await PlatformCategory.findOneAndUpdate(
        { slug },
        {
          $set: {
            name: parsed.name ?? cfg.name,
            description: parsed.description ?? cfg.shortDescription,
            accentColor: cfg.defaultThemeAccent,
            isActive: parsed.isActive ?? true,
          },
        },
        { upsert: true, returnDocument: "after" }
      ).lean();
      return ok({ category: doc }, 200, requestId);
    }

    const updated = await PlatformCategory.findByIdAndUpdate(
      parsed.id,
      {
        $set: {
          ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
          ...(parsed.name !== undefined ? { name: parsed.name } : {}),
          ...(parsed.description !== undefined ? { description: parsed.description } : {}),
        },
      },
      { returnDocument: "after" }
    ).lean();
    if (!updated) throw new AppError("NOT_FOUND", "Category not found.", 404);
    return ok({ category: updated }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/admin/categories", requestId);
  }
}

export async function DELETE(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id || id.startsWith("builtin-")) {
      throw new AppError("FORBIDDEN", "Built-in industry categories cannot be deleted.", 400);
    }
    await connectDB();
    await PlatformCategory.findByIdAndDelete(id);
    return ok({ deleted: true }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/admin/categories", requestId);
  }
}
