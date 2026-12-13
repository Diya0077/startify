import { getAuthenticatedSession } from "@/server/auth/session";
import { connectDB } from "@/server/db/mongoose";
import {
  Business,
  ContactSubmission,
  Payment,
  Subscription,
  User,
} from "@/server/models";
import { AppError, handleApiError, ok } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";

export async function GET() {
  const requestId = createRequestId();
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
    if (!auth.user.isPlatformAdmin) {
      throw new AppError("FORBIDDEN", "Platform administrator access required.", 403);
    }

    await connectDB();

    const [
      totalUsers,
      verifiedUsers,
      totalBusinesses,
      industryBreakdown,
      planBreakdown,
      saasRevenueAgg,
      recentUsers,
      recentContacts,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ emailVerified: true }),
      Business.countDocuments({}),
      Business.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$industry", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Subscription.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$planId", count: { $sum: 1 } } },
      ]),
      Payment.aggregate<{ totalMinor: number }>([
        { $match: { flow: "SAAS_SUBSCRIPTION", status: "CAPTURED" } },
        { $group: { _id: null, totalMinor: { $sum: "$amountMinor" } } },
      ]),
      User.find({})
        .select("name email avatar emailVerified authenticationProviders systemRole status createdAt lastLoginAt")
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      ContactSubmission.find({}).sort({ createdAt: -1 }).limit(30).lean(),
    ]);

    return ok(
      {
        stats: {
          totalUsers,
          verifiedUsers,
          totalBusinesses,
          saasRevenueMinor: saasRevenueAgg[0]?.totalMinor ?? 0,
        },
        industryBreakdown: industryBreakdown.map((i) => ({ industry: i._id, count: i.count })),
        planBreakdown: planBreakdown.map((p) => ({ planId: p._id, count: p.count })),
        users: recentUsers.map((u) => ({
          id: u._id.toString(),
          name: u.name,
          email: u.email,
          avatar: u.avatar,
          emailVerified: u.emailVerified,
          providers: u.authenticationProviders,
          systemRole: u.systemRole,
          status: u.status,
          createdAt: u.createdAt,
          lastLoginAt: u.lastLoginAt,
        })),
        contacts: recentContacts.map((c) => ({
          id: c._id.toString(),
          name: c.name,
          email: c.email,
          subject: c.subject,
          message: c.message,
          emailStatus: c.emailStatus,
          createdAt: c.createdAt,
        })),
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, "/api/admin/overview", requestId);
  }
}
