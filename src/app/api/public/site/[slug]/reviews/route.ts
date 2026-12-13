import { z } from "zod";
import { connectDB } from "@/server/db/mongoose";
import { Website, WebsiteReview } from "@/server/models";
import { AppError, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { checkRateLimit, getClientIp } from "@/server/security/rate-limit";

const submitReviewSchema = z.object({
  authorName: z.string().trim().min(2).max(100),
  authorRole: z.string().trim().max(100).optional(),
  authorEmail: z.string().trim().email().optional().or(z.literal("")),
  rating: z.number().int().min(1).max(5),
  quote: z.string().trim().min(5).max(1000),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const requestId = createRequestId();
  try {
    const { slug } = await context.params;
    await connectDB();
    const website = await Website.findOne({ slug: slug.toLowerCase(), status: "PUBLISHED" })
      .select("_id")
      .lean();
    if (!website) {
      throw new AppError("NOT_FOUND", "Published website not found.", 404);
    }

    const reviews = await WebsiteReview.find({
      websiteId: website._id,
      status: "APPROVED",
    })
      .select("authorName authorRole rating quote businessReply repliedAt createdAt")
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    return ok(
      {
        reviews: reviews.map((r) => ({ ...r, id: r._id.toString() })),
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/public/site/[slug]/reviews", requestId);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const requestId = createRequestId();
  try {
    const ip = getClientIp(request.headers);
    const rl = checkRateLimit(`site-review:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      throw new AppError("RATE_LIMITED", "Too many reviews submitted. Please try again later.", 429);
    }

    const { slug } = await context.params;
    const body = await request.json();
    const parsed = submitReviewSchema.parse(body);

    await connectDB();
    const website = await Website.findOne({ slug: slug.toLowerCase(), status: "PUBLISHED" })
      .select("_id businessId slug")
      .lean();
    if (!website) {
      throw new AppError("NOT_FOUND", "Published website not found.", 404);
    }

    const created = await WebsiteReview.create({
      businessId: website.businessId,
      websiteId: website._id,
      websiteSlug: website.slug,
      authorName: parsed.authorName,
      authorRole: parsed.authorRole || undefined,
      authorEmail: parsed.authorEmail || undefined,
      rating: parsed.rating,
      quote: parsed.quote,
      status: "APPROVED",
    });

    return ok(
      {
        review: {
          id: created._id.toString(),
          authorName: created.authorName,
          authorRole: created.authorRole,
          rating: created.rating,
          quote: created.quote,
          createdAt: created.createdAt,
        },
      },
      201,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/public/site/[slug]/reviews", requestId);
  }
}
