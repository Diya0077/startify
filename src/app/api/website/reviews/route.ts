import { Types } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/server/db/mongoose";
import { WebsiteReview } from "@/server/models";
import { requireTenantContext } from "@/server/auth/tenant";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";

const patchReviewSchema = z.object({
  reviewId: z.string().min(1),
  status: z.enum(["PENDING", "APPROVED", "HIDDEN"]).optional(),
  businessReply: z.string().trim().max(600).optional(),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("website:read");
    await connectDB();
    const reviews = await WebsiteReview.find({
      businessId: new Types.ObjectId(ctx.businessId),
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return ok(
      {
        reviews: reviews.map((r) => ({ ...r, id: r._id.toString() })),
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/website/reviews", requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const body = await request.json();
    const parsed = patchReviewSchema.parse(body);

    await connectDB();
    const review = await WebsiteReview.findOne({
      _id: new Types.ObjectId(parsed.reviewId),
      businessId: new Types.ObjectId(ctx.businessId),
    });

    if (!review) {
      throw new AppError("NOT_FOUND", "Review not found.", 404);
    }

    if (parsed.status) review.status = parsed.status;
    if (typeof parsed.businessReply === "string") {
      review.businessReply = parsed.businessReply;
      review.repliedAt = new Date();
    }
    await review.save();

    return ok({ review: { ...review.toObject(), id: review._id.toString() } }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/reviews", requestId);
  }
}

export async function DELETE(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const ctx = await requireTenantContext("website:write");
    const { searchParams } = new URL(request.url);
    const reviewId = searchParams.get("reviewId");
    if (!reviewId) {
      throw new AppError("BAD_REQUEST", "reviewId is required.", 400);
    }

    await connectDB();
    const deleted = await WebsiteReview.findOneAndDelete({
      _id: new Types.ObjectId(reviewId),
      businessId: new Types.ObjectId(ctx.businessId),
    });
    if (!deleted) {
      throw new AppError("NOT_FOUND", "Review not found.", 404);
    }

    return ok({ deleted: true }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/website/reviews", requestId);
  }
}
