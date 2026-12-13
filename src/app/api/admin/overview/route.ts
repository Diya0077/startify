import { getAuthenticatedSession } from "@/server/auth/session";
import { connectDB } from "@/server/db/mongoose";
import {
  Business,
  ContactSubmission,
  CustomDomain,
  Payment,
  Subscription,
  User,
  Website,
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
      recentBusinesses,
      customDomains,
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
        .limit(100)
        .lean(),
      ContactSubmission.find({}).sort({ createdAt: -1 }).limit(50).lean(),
      Business.find({}).select("name slug industry createdAt").sort({ createdAt: -1 }).limit(50).lean(),
      CustomDomain.find({}).select("businessId domain status isPrimary createdAt").sort({ createdAt: -1 }).limit(50).lean(),
    ]);

    const businessIds = recentBusinesses.map((b) => b._id);
    const [subs, websites] = await Promise.all([
      Subscription.find({ businessId: { $in: businessIds } }).select("businessId planId status").lean(),
      Website.find({ businessId: { $in: businessIds } }).select("businessId slug status").lean(),
    ]);
    const subMap = new Map(subs.map((s) => [s.businessId.toString(), s]));
    const siteMap = new Map(websites.map((w) => [w.businessId.toString(), w]));
    const bizNameMap = new Map(recentBusinesses.map((b) => [b._id.toString(), b.name]));

    return ok(
      {
        stats: {
          totalUsers,
          verifiedUsers,
          totalBusinesses,
          totalCustomDomains: customDomains.length,
          saasRevenueMinor: saasRevenueAgg[0]?.totalMinor ?? 0,
          unreadMessages: recentContacts.filter((c) => !c.isRead).length,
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
        businesses: recentBusinesses.map((b) => {
          const id = b._id.toString();
          const sub = subMap.get(id);
          const site = siteMap.get(id);
          return {
            id,
            name: b.name,
            slug: site?.slug ?? b.slug,
            industry: b.industry,
            planId: sub?.planId ?? "FREE",
            websiteStatus: site?.status ?? "DRAFT",
            createdAt: b.createdAt,
          };
        }),
        domains: customDomains.map((d) => ({
          id: d._id.toString(),
          domain: d.domain,
          status: d.status,
          isPrimary: d.isPrimary,
          businessName: bizNameMap.get(d.businessId.toString()) ?? "Workspace",
          createdAt: d.createdAt,
        })),
        contacts: recentContacts.map((c) => ({
          id: c._id.toString(),
          name: c.name,
          email: c.email,
          subject: c.subject,
          message: c.message,
          emailStatus: c.emailStatus,
          isRead: Boolean(c.isRead),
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

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    const auth = await getAuthenticatedSession();
    if (!auth) throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
    if (!auth.user.isPlatformAdmin) {
      throw new AppError("FORBIDDEN", "Platform administrator access required.", 403);
    }

    await connectDB();
    const body = (await request.json()) as {
      messageId?: string;
      isRead?: boolean;
      markAllRead?: boolean;
      userId?: string;
      status?: "ACTIVE" | "SUSPENDED";
    };

    if (body.markAllRead) {
      await ContactSubmission.updateMany({ isRead: false }, { $set: { isRead: true } });
      return ok({ updated: true }, 200, requestId);
    }

    if (body.messageId) {
      await ContactSubmission.findByIdAndUpdate(body.messageId, {
        $set: { isRead: body.isRead ?? true },
      });
      return ok({ updated: true }, 200, requestId);
    }

    if (body.userId && (body.status === "ACTIVE" || body.status === "SUSPENDED")) {
      if (body.userId === auth.userId) {
        throw new AppError("FORBIDDEN", "You cannot suspend your own administrator account.", 400);
      }
      await User.findByIdAndUpdate(body.userId, { $set: { status: body.status } });
      return ok({ updated: true }, 200, requestId);
    }

    throw new AppError("BAD_REQUEST", "Invalid patch payload.", 400);
  } catch (error) {
    return handleApiError(error, "/api/admin/overview", requestId);
  }
}
