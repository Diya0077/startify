import { Types } from "mongoose";
import { getPlanDefinition, type PlanEntitlements, type PlanId } from "@/lib/constants/plans";
import { connectDB } from "@/server/db/mongoose";
import {
  AiUsage,
  Booking,
  Business,
  Course,
  Customer,
  Invoice,
  MediaAsset,
  Membership,
  Subscription,
  Website,
} from "@/server/models";
import { AppError } from "@/server/security/http";

export interface ResolvedEntitlements {
  planId: PlanId;
  status: string;
  entitlements: PlanEntitlements;
}

export async function getBusinessEntitlements(businessId: string): Promise<ResolvedEntitlements> {
  await connectDB();
  const sub = await Subscription.findOne({ businessId: new Types.ObjectId(businessId) })
    .select("planId status customLimits gracePeriodEndsAt currentPeriodEnd")
    .lean();

  const now = new Date();
  const inGracePeriod =
    sub?.status === "PAST_DUE" &&
    Boolean(sub.gracePeriodEndsAt && new Date(sub.gracePeriodEndsAt) > now);

  // Active, trialing, or within grace period retain plan entitlements; halted/cancelled/expired fall back to FREE
  const activePlanId: PlanId =
    sub && (sub.status === "ACTIVE" || sub.status === "TRIALING" || inGracePeriod)
      ? sub.planId
      : "FREE";

  const base = getPlanDefinition(activePlanId);
  const merged: PlanEntitlements = {
    ...base.entitlements,
    ...(sub?.customLimits ? (sub.customLimits as Partial<PlanEntitlements>) : {}),
  };

  return {
    planId: base.id,
    status: sub?.status ?? "ACTIVE",
    entitlements: merged,
  };
}

export type LimitedResource =
  | "customers"
  | "bookings"
  | "invoices"
  | "courses"
  | "team"
  | "websites"
  | "media"
  | "custom_html"
  | "ai";

export async function assertPlanLimit(
  businessId: string,
  resource: LimitedResource
): Promise<void> {
  const { planId, entitlements } = await getBusinessEntitlements(businessId);
  const bId = new Types.ObjectId(businessId);

  if (resource === "customers" && entitlements.maxCustomers !== null) {
    const count = await Customer.countDocuments({ businessId: bId });
    if (count >= entitlements.maxCustomers) {
      throw new AppError(
        "PLAN_LIMIT_REACHED",
        `Your ${planId} plan allows up to ${entitlements.maxCustomers} customers. Upgrade to add more.`,
        403
      );
    }
  }

  if (resource === "bookings" && entitlements.maxBookings !== null) {
    const count = await Booking.countDocuments({ businessId: bId });
    if (count >= entitlements.maxBookings) {
      throw new AppError(
        "PLAN_LIMIT_REACHED",
        `Your ${planId} plan allows up to ${entitlements.maxBookings} bookings. Upgrade to add more.`,
        403
      );
    }
  }

  if (resource === "invoices" && entitlements.maxInvoices !== null) {
    const count = await Invoice.countDocuments({ businessId: bId });
    if (count >= entitlements.maxInvoices) {
      throw new AppError(
        "PLAN_LIMIT_REACHED",
        `Your ${planId} plan allows up to ${entitlements.maxInvoices} invoices. Upgrade to add more.`,
        403
      );
    }
  }

  if (resource === "courses" && entitlements.maxCourses !== null) {
    const count = await Course.countDocuments({ businessId: bId });
    if (count >= entitlements.maxCourses) {
      throw new AppError(
        "PLAN_LIMIT_REACHED",
        `Your ${planId} plan allows up to ${entitlements.maxCourses} courses. Upgrade to ${planId === "FREE" ? "Starter (up to 50 courses) or Growth (unlimited)" : "Growth (unlimited courses)"} to add more.`,
        403
      );
    }
  }

  if (resource === "team" && entitlements.maxTeamMembers !== null) {
    const count = await Membership.countDocuments({
      businessId: bId,
      invitationStatus: { $in: ["ACTIVE", "INVITED"] },
    });
    if (count >= entitlements.maxTeamMembers) {
      throw new AppError(
        "PLAN_LIMIT_REACHED",
        `Your ${planId} plan allows up to ${entitlements.maxTeamMembers} team member(s). Upgrade to invite more.`,
        403
      );
    }
  }

  if (resource === "websites" && entitlements.maxWebsites !== null) {
    const count = await Website.countDocuments({ businessId: bId });
    if (count >= entitlements.maxWebsites) {
      throw new AppError(
        "PLAN_LIMIT_REACHED",
        `Your ${planId} plan allows up to ${entitlements.maxWebsites} website(s).`,
        403
      );
    }
  }

  if (resource === "media" && entitlements.maxMediaAssets !== null) {
    const count = await MediaAsset.countDocuments({ businessId: bId });
    if (count >= entitlements.maxMediaAssets) {
      throw new AppError(
        "PLAN_LIMIT_REACHED",
        `Your ${planId} plan allows up to ${entitlements.maxMediaAssets} media assets.`,
        403
      );
    }
  }

  if (resource === "custom_html" && !entitlements.customHtmlEnabled) {
    throw new AppError(
      "PLAN_FEATURE_LOCKED",
      "Custom HTML pages & HTML import/export are available from the Starter plan and above. Upgrade your plan to unlock.",
      403
    );
  }

  if (resource === "ai") {
    if (!entitlements.aiEnabled) {
      throw new AppError(
        "PLAN_FEATURE_LOCKED",
        `AI Assistant is available on Growth, Scale, and Enterprise plans.`,
        403
      );
    }
    if (entitlements.aiRequestsPerMonth !== null) {
      const monthKey = new Date().toISOString().slice(0, 7);
      const count = await AiUsage.countDocuments({ businessId: bId, monthKey });
      if (count >= entitlements.aiRequestsPerMonth) {
        throw new AppError(
          "PLAN_LIMIT_REACHED",
          `Monthly AI generation limit (${entitlements.aiRequestsPerMonth}) reached for this billing month.`,
          403
        );
      }
    }
  }
}

export async function assertWorkspaceCreationLimit(userId: string): Promise<void> {
  await connectDB();
  const ownedBusinesses = await Business.find({ ownerId: new Types.ObjectId(userId) })
    .select("_id")
    .lean();
  if (ownedBusinesses.length === 0) return;

  // Check highest active plan among user's owned businesses
  const subs = await Subscription.find({
    businessId: { $in: ownedBusinesses.map((b) => b._id) },
    status: { $in: ["ACTIVE", "TRIALING"] },
  })
    .select("planId")
    .lean();

  let maxWorkspaces: number | null = 1;
  for (const s of subs) {
    const def = getPlanDefinition(s.planId);
    if (def.entitlements.maxWorkspaces === null) {
      maxWorkspaces = null;
      break;
    }
    if (def.entitlements.maxWorkspaces > maxWorkspaces) {
      maxWorkspaces = def.entitlements.maxWorkspaces;
    }
  }

  if (maxWorkspaces !== null && ownedBusinesses.length >= maxWorkspaces) {
    throw new AppError(
      "PLAN_LIMIT_REACHED",
      `Your current plan allows up to ${maxWorkspaces} workspace(s). Upgrade to Growth or Scale for multiple branches.`,
      403
    );
  }
}

export async function getWorkspaceUsageSnapshot(businessId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const monthKey = new Date().toISOString().slice(0, 7);

  const [customers, bookings, invoices, courses, teamMembers, websites, mediaAssets, aiRequestsThisMonth] =
    await Promise.all([
      Customer.countDocuments({ businessId: bId }),
      Booking.countDocuments({ businessId: bId }),
      Invoice.countDocuments({ businessId: bId }),
      Course.countDocuments({ businessId: bId }),
      Membership.countDocuments({ businessId: bId, invitationStatus: "ACTIVE" }),
      Website.countDocuments({ businessId: bId }),
      MediaAsset.countDocuments({ businessId: bId }),
      AiUsage.countDocuments({ businessId: bId, monthKey }),
    ]);

  return {
    customers,
    bookings,
    invoices,
    courses,
    teamMembers,
    websites,
    mediaAssets,
    aiRequestsThisMonth,
  };
}
