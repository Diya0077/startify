import { z } from "zod";
import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import { LearnerProfile, User } from "@/server/models";
import { getAuthenticatedSession } from "@/server/auth/session";
import { AppError, assertSameOrigin, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";
import { getLearnerDashboardData } from "@/server/services/lms.service";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  headline: z.string().trim().max(160).optional(),
  bio: z.string().trim().max(1000).optional(),
  phone: z.string().trim().max(40).optional(),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      throw new AppError("UNAUTHORIZED", "Please sign in to access your learning dashboard.", 401);
    }

    await connectDB();
    const user = await User.findById(new Types.ObjectId(session.userId))
      .select("name email systemRole")
      .lean();
    if (!user) {
      throw new AppError("UNAUTHORIZED", "Account not found.", 401);
    }

    const data = await getLearnerDashboardData(session.userId);
    return ok(
      {
        user: {
          id: session.userId,
          name: user.name,
          email: user.email,
          systemRole: user.systemRole,
        },
        ...data,
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/learn/dashboard", requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const session = await getAuthenticatedSession();
    if (!session) {
      throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
    }

    const body = await request.json();
    const parsed = updateProfileSchema.parse(body);

    await connectDB();
    const uId = new Types.ObjectId(session.userId);

    if (parsed.name !== undefined) {
      await User.findByIdAndUpdate(uId, { $set: { name: parsed.name } });
    }

    const profile = await LearnerProfile.findOneAndUpdate(
      { userId: uId },
      {
        $set: {
          ...(parsed.headline !== undefined ? { headline: parsed.headline } : {}),
          ...(parsed.bio !== undefined ? { bio: parsed.bio } : {}),
          ...(parsed.phone !== undefined ? { phone: parsed.phone } : {}),
        },
      },
      { upsert: true, returnDocument: "after" }
    ).lean();

    return ok({ profile }, 200, requestId);
  } catch (error) {
    return handleApiError(error, "/api/learn/dashboard", requestId);
  }
}
