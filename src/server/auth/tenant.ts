import "server-only";
import { cookies, headers } from "next/headers";
import { Types } from "mongoose";
import { getEffectivePermissions, hasPermission, type Permission, type Role } from "@/lib/constants/permissions";
import { getIndustryConfig, type IndustryId } from "@/lib/constants/industries";
import { connectDB } from "@/server/db/mongoose";
import { Business, Membership, Subscription } from "@/server/models";
import { AppError } from "@/server/security/http";
import { getAuthenticatedSession, type AuthenticatedSession } from "./session";
import { WORKSPACE_COOKIE_NAME } from "./jwt";
import { getPlanDefinition, type PlanId } from "@/lib/constants/plans";

export interface WorkspaceSummary {
  businessId: string;
  name: string;
  slug: string;
  industry: IndustryId;
  logo?: string;
  role: Role;
  currency: string;
  timezone: string;
}

export interface TenantContext {
  user: AuthenticatedSession["user"];
  userId: string;
  sessionId: string;
  businessId: string;
  business: {
    id: string;
    name: string;
    slug: string;
    industry: IndustryId;
    logo?: string;
    description?: string;
    email?: string;
    phone?: string;
    address?: string;
    timezone: string;
    currency: string;
    taxInformation: {
      gstin?: string;
      pan?: string;
      legalName?: string;
      defaultTaxRateBps: number;
      placeOfSupply?: string;
    };
    settings: {
      bookingBufferMinutes: number;
      whatsappNumber?: string;
      googleMapsUrl?: string;
      invoicePrefix: string;
      nextInvoiceSeq: number;
    };
  };
  role: Role;
  permissions: Set<Permission>;
  planId: PlanId;
  canCreateWorkspace: boolean;
  industryConfig: ReturnType<typeof getIndustryConfig>;
  workspaces: WorkspaceSummary[];
}

export async function getUserWorkspaces(userId: string): Promise<WorkspaceSummary[]> {
  await connectDB();
  const memberships = await Membership.find({
    userId: new Types.ObjectId(userId),
    invitationStatus: "ACTIVE",
  })
    .select("businessId role")
    .lean();

  if (memberships.length === 0) return [];

  const businessIds = memberships.map((m) => m.businessId);
  const businesses = await Business.find({ _id: { $in: businessIds } })
    .select("name slug industry logo currency timezone")
    .lean();

  const businessMap = new Map(businesses.map((b) => [b._id.toString(), b]));

  const summaries: WorkspaceSummary[] = [];
  for (const m of memberships) {
    const b = businessMap.get(m.businessId.toString());
    if (!b) continue;
    summaries.push({
      businessId: b._id.toString(),
      name: b.name,
      slug: b.slug,
      industry: b.industry,
      logo: b.logo,
      role: m.role,
      currency: b.currency,
      timezone: b.timezone,
    });
  }
  return summaries;
}

export async function resolveTenantContext(explicitBusinessId?: string): Promise<TenantContext | null> {
  const auth = await getAuthenticatedSession();
  if (!auth) return null;

  await connectDB();
  const workspaces = await getUserWorkspaces(auth.userId);
  if (workspaces.length === 0) {
    return null;
  }

  const cookieStore = await cookies();
  const headerStore = await headers();
  const requestedId =
    explicitBusinessId ||
    headerStore.get("x-workspace-id") ||
    cookieStore.get(WORKSPACE_COOKIE_NAME)?.value ||
    auth.activeBusinessIdFromSession;

  const selected =
    (requestedId && workspaces.find((w) => w.businessId === requestedId)) || workspaces[0];

  if (!selected) return null;

  const [membership, business, subscription] = await Promise.all([
    Membership.findOne({
      userId: new Types.ObjectId(auth.userId),
      businessId: new Types.ObjectId(selected.businessId),
      invitationStatus: "ACTIVE",
    })
      .select("role permissions")
      .lean(),
    Business.findById(selected.businessId).lean(),
    Subscription.findOne({ businessId: new Types.ObjectId(selected.businessId) })
      .select("planId status")
      .lean(),
  ]);

  if (!membership || !business) return null;

  const planDef = getPlanDefinition(subscription?.planId);
  const planId = planDef.id;
  const maxWorkspaces = planDef.entitlements.maxWorkspaces;
  const ownedCount = workspaces.filter((w) => w.role === "OWNER").length;
  const canCreateWorkspace = maxWorkspaces === null || ownedCount < maxWorkspaces;

  return {
    user: auth.user,
    userId: auth.userId,
    sessionId: auth.sessionId,
    businessId: business._id.toString(),
    business: {
      id: business._id.toString(),
      name: business.name,
      slug: business.slug,
      industry: business.industry,
      logo: business.logo,
      description: business.description,
      email: business.email,
      phone: business.phone,
      address: business.address,
      timezone: business.timezone,
      currency: business.currency,
      taxInformation: {
        gstin: business.taxInformation?.gstin,
        pan: business.taxInformation?.pan,
        legalName: business.taxInformation?.legalName,
        defaultTaxRateBps: business.taxInformation?.defaultTaxRateBps ?? 1800,
        placeOfSupply: business.taxInformation?.placeOfSupply,
      },
      settings: {
        bookingBufferMinutes: business.settings?.bookingBufferMinutes ?? 10,
        whatsappNumber: business.settings?.whatsappNumber,
        googleMapsUrl: business.settings?.googleMapsUrl,
        invoicePrefix: business.settings?.invoicePrefix ?? "INV",
        nextInvoiceSeq: business.settings?.nextInvoiceSeq ?? 1,
      },
    },
    role: membership.role,
    permissions: getEffectivePermissions(membership.role, membership.permissions),
    planId,
    canCreateWorkspace,
    industryConfig: getIndustryConfig(business.industry),
    workspaces,
  };
}

/**
 * Enforces authentication, active workspace membership, and optional RBAC permission.
 * Never trusts client-supplied businessId without verifying Membership.
 */
export async function requireTenantContext(
  requiredPermission?: Permission,
  explicitBusinessId?: string
): Promise<TenantContext> {
  const auth = await getAuthenticatedSession();
  if (!auth) {
    throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
  }

  // If client explicitly asked for a specific businessId, verify they belong to THAT businessId.
  if (explicitBusinessId) {
    if (!Types.ObjectId.isValid(explicitBusinessId)) {
      throw new AppError("INVALID_WORKSPACE", "Invalid workspace identifier.", 400);
    }
    const isMember = await Membership.exists({
      userId: new Types.ObjectId(auth.userId),
      businessId: new Types.ObjectId(explicitBusinessId),
      invitationStatus: "ACTIVE",
    });
    if (!isMember) {
      throw new AppError("FORBIDDEN", "You do not have access to this workspace.", 403);
    }
  }

  const ctx = await resolveTenantContext(explicitBusinessId);
  if (!ctx) {
    throw new AppError(
      "WORKSPACE_REQUIRED",
      "Please create or join a business workspace first.",
      403
    );
  }

  if (requiredPermission && !hasPermission(ctx.role, Array.from(ctx.permissions), requiredPermission)) {
    throw new AppError(
      "FORBIDDEN",
      `Missing permission '${requiredPermission}' for this action.`,
      403
    );
  }

  return ctx;
}
