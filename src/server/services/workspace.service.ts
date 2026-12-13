import { Types } from "mongoose";
import { getIndustryConfig, type IndustryId } from "@/lib/constants/industries";
import { type Role } from "@/lib/constants/permissions";
import { connectDB } from "@/server/db/mongoose";
import {
  Business,
  Invitation,
  Membership,
  Service,
  Session,
  Staff,
  Subscription,
  User,
  Website,
} from "@/server/models";
import { generateSecureToken, sha256 } from "@/server/security/crypto";
import { AppError } from "@/server/security/http";
import { recordAuditLog } from "./audit.service";
import { assertPlanLimit, assertWorkspaceCreationLimit } from "./entitlement.service";
import { sendTransactionalEmail } from "./notification.service";

function slugifyName(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "business"
  );
}

async function generateUniqueBusinessSlug(preferred: string): Promise<string> {
  const base = slugifyName(preferred);
  let candidate = base;
  let attempt = 0;
  while (await Business.exists({ slug: candidate })) {
    attempt += 1;
    candidate = `${base}-${Math.floor(100 + Math.random() * 900 + attempt)}`;
  }
  return candidate;
}

export async function createBusinessWorkspace(params: {
  userId: string;
  name: string;
  slug?: string;
  industry: IndustryId;
  description?: string;
  email?: string;
  phone?: string;
  address?: string;
  logo?: string;
  timezone?: string;
  currency?: string;
  sessionId?: string;
}) {
  await connectDB();
  await assertWorkspaceCreationLimit(params.userId);

  const user = await User.findById(params.userId).select("name email").lean();
  if (!user) {
    throw new AppError("USER_NOT_FOUND", "User account not found.", 404);
  }

  const slug = params.slug
    ? await (async () => {
        const clean = slugifyName(params.slug!);
        if (await Business.exists({ slug: clean })) {
          throw new AppError("SLUG_TAKEN", "This workspace URL slug is already in use.", 409);
        }
        return clean;
      })()
    : await generateUniqueBusinessSlug(params.name);

  const industryConfig = getIndustryConfig(params.industry);

  const business = await Business.create({
    name: params.name.trim(),
    slug,
    industry: params.industry,
    description: params.description || industryConfig.shortDescription,
    email: params.email || user.email,
    phone: params.phone,
    address: params.address,
    logo: params.logo,
    timezone: params.timezone || "Asia/Kolkata",
    currency: (params.currency || "INR").toUpperCase(),
    ownerId: new Types.ObjectId(params.userId),
  });

  const [subscription] = await Promise.all([
    Subscription.create({
      businessId: business._id,
      planId: "FREE",
      billingInterval: "MONTHLY",
      status: "ACTIVE",
    }),
    Membership.create({
      userId: new Types.ObjectId(params.userId),
      businessId: business._id,
      role: "OWNER",
      permissions: [],
      invitationStatus: "ACTIVE",
      joinedAt: new Date(),
    }),
  ]);

  await Business.updateOne({ _id: business._id }, { $set: { subscriptionId: subscription._id } });

  // Seed default Website draft, primary staff profile, and starter industry services
  const staff = await Staff.create({
    businessId: business._id,
    userId: new Types.ObjectId(params.userId),
    name: user.name,
    email: user.email,
    roleTitle: industryConfig.terminology.staffLabel,
    isActive: true,
  });

  await Promise.all([
    Website.create({
      businessId: business._id,
      slug,
      templateId: industryConfig.websiteTemplateId,
      theme: {
        primaryColor: industryConfig.defaultThemeAccent,
        mode: "dark",
        fontStyle: "modern",
      },
      branding: {
        businessName: business.name,
        tagline: industryConfig.shortDescription,
        logoUrl: business.logo,
        email: business.email,
        phone: business.phone,
        address: business.address,
      },
      sections: {
        hero: {
          headline: industryConfig.defaultHeroHeadline,
          subheadline: industryConfig.defaultHeroSubheadline,
          ctaText: `Book ${industryConfig.terminology.bookingLabel}`,
          heroImageUrl: industryConfig.imageUrl,
        },
        about: {
          title: `Welcome to ${business.name}`,
          body: business.description || industryConfig.shortDescription,
        },
        gallery: [],
        testimonials: [],
        faqs: [],
        showServices: true,
        showPricing: true,
        showContactForm: true,
      },
      seo: {
        title: `${business.name} | ${industryConfig.name}`,
        description: industryConfig.defaultHeroSubheadline,
        keywords: [business.name, industryConfig.name],
      },
      status: "DRAFT",
    }),
    Service.insertMany(
      industryConfig.defaultServices.map((svc) => ({
        businessId: business._id,
        name: svc.name,
        category: svc.category,
        durationMinutes: svc.durationMinutes,
        priceMinor: svc.priceMinor,
        description: svc.description,
        image: svc.image || industryConfig.imageUrl,
        isAvailable: true,
        assignedStaffIds: [staff._id],
        taxRateBps: 1800,
      }))
    ),
  ]);

  if (params.sessionId) {
    await Session.updateOne(
      { _id: params.sessionId },
      { $set: { activeBusinessId: business._id } }
    );
  }

  await recordAuditLog({
    businessId: business._id.toString(),
    actorId: params.userId,
    action: "WORKSPACE_CREATED",
    resourceType: "Business",
    resourceId: business._id.toString(),
  });

  return {
    businessId: business._id.toString(),
    name: business.name,
    slug: business.slug,
    industry: business.industry,
  };
}

export async function switchActiveWorkspace(
  userId: string,
  sessionId: string,
  businessId: string
) {
  await connectDB();
  if (!Types.ObjectId.isValid(businessId)) {
    throw new AppError("INVALID_WORKSPACE", "Invalid workspace ID.", 400);
  }

  const membership = await Membership.findOne({
    userId: new Types.ObjectId(userId),
    businessId: new Types.ObjectId(businessId),
    invitationStatus: "ACTIVE",
  })
    .select("_id")
    .lean();

  if (!membership) {
    throw new AppError("FORBIDDEN", "You are not a member of this workspace.", 403);
  }

  await Session.updateOne(
    { _id: sessionId, userId: new Types.ObjectId(userId) },
    { $set: { activeBusinessId: new Types.ObjectId(businessId) } }
  );

  return { activeBusinessId: businessId };
}

export async function updateBusinessProfile(
  businessId: string,
  actorId: string,
  updates: Record<string, unknown>
) {
  await connectDB();
  const business = await Business.findByIdAndUpdate(
    businessId,
    { $set: updates },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!business) {
    throw new AppError("NOT_FOUND", "Business not found.", 404);
  }

  if (typeof updates.logo === "string" && updates.logo.trim()) {
    await User.updateOne(
      { _id: actorId, $or: [{ avatar: { $exists: false } }, { avatar: "" }, { avatar: null }] },
      { $set: { avatar: updates.logo.trim() } }
    );
  }

  await recordAuditLog({
    businessId,
    actorId,
    action: "BUSINESS_UPDATED",
    resourceType: "Business",
    resourceId: businessId,
  });

  return business;
}

export async function listWorkspaceTeam(businessId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const [memberships, invitations] = await Promise.all([
    Membership.find({ businessId: bId })
      .populate("userId", "name email avatar status lastLoginAt")
      .sort({ createdAt: 1 })
      .lean(),
    Invitation.find({ businessId: bId, status: "PENDING" })
      .select("email role status expiresAt createdAt")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  return {
    members: memberships.map((m) => {
      const u = m.userId as unknown as {
        _id: Types.ObjectId;
        name: string;
        email: string;
        avatar?: string;
        status?: string;
      };
      return {
        id: m._id.toString(),
        userId: u?._id?.toString() ?? "",
        name: u?.name ?? "Unknown",
        email: u?.email ?? "",
        avatar: u?.avatar,
        role: m.role,
        permissions: m.permissions,
        invitationStatus: m.invitationStatus,
        joinedAt: m.joinedAt,
      };
    }),
    invitations: invitations.map((inv) => ({
      id: inv._id.toString(),
      email: inv.email,
      role: inv.role,
      status: inv.status,
      expiresAt: inv.expiresAt,
      createdAt: inv.createdAt,
    })),
  };
}

export async function inviteTeamMember(params: {
  businessId: string;
  businessName: string;
  actorId: string;
  email: string;
  role: Exclude<Role, "OWNER">;
  permissions?: string[];
}) {
  await connectDB();
  await assertPlanLimit(params.businessId, "team");

  const normalizedEmail = params.email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail }).select("_id").lean();

  if (existingUser) {
    const existingMember = await Membership.findOne({
      businessId: new Types.ObjectId(params.businessId),
      userId: existingUser._id,
    }).lean();
    if (existingMember) {
      throw new AppError("ALREADY_MEMBER", "This user is already a member of the workspace.", 409);
    }
  }

  const rawToken = generateSecureToken(24);
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const invitation = await Invitation.create({
    businessId: new Types.ObjectId(params.businessId),
    email: normalizedEmail,
    role: params.role,
    permissions: params.permissions ?? [],
    tokenHash,
    invitedBy: new Types.ObjectId(params.actorId),
    status: "PENDING",
    expiresAt,
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const inviteUrl = `${appUrl}/accept-invite?token=${rawToken}`;

  await sendTransactionalEmail({
    businessId: params.businessId,
    userId: params.actorId,
    type: "TEAM_INVITATION",
    to: normalizedEmail,
    subject: `You're invited to join ${params.businessName} on Startify`,
    html: `<p>You have been invited as <strong>${params.role}</strong> to <strong>${params.businessName}</strong>.</p><p>Accept your invite here: <a href="${inviteUrl}">${inviteUrl}</a></p>`,
    idempotencyKey: `invite-${invitation._id.toString()}`,
  });

  await recordAuditLog({
    businessId: params.businessId,
    actorId: params.actorId,
    action: "TEAM_INVITED",
    resourceType: "Invitation",
    resourceId: invitation._id.toString(),
    metadata: { role: params.role },
  });

  return {
    id: invitation._id.toString(),
    email: invitation.email,
    role: invitation.role,
    expiresAt: invitation.expiresAt,
    inviteUrlDev: process.env.NODE_ENV !== "production" ? inviteUrl : undefined,
  };
}

export async function acceptTeamInvitation(userId: string, rawToken: string) {
  await connectDB();
  const user = await User.findById(userId).select("email").lean();
  if (!user) {
    throw new AppError("UNAUTHORIZED", "User account not found.", 401);
  }

  const invitation = await Invitation.findOne({
    tokenHash: sha256(rawToken),
    status: "PENDING",
    expiresAt: { $gt: new Date() },
  });

  if (!invitation) {
    throw new AppError("INVALID_INVITE", "Invitation is invalid or has expired.", 400);
  }

  if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
    throw new AppError(
      "EMAIL_MISMATCH",
      `This invitation was sent to ${invitation.email}. Please sign in with that email address.`,
      403
    );
  }

  await Membership.findOneAndUpdate(
    { userId: new Types.ObjectId(userId), businessId: invitation.businessId },
    {
      $set: {
        role: invitation.role,
        permissions: invitation.permissions,
        invitationStatus: "ACTIVE",
        joinedAt: new Date(),
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  invitation.status = "ACCEPTED";
  invitation.acceptedAt = new Date();
  await invitation.save();

  return { businessId: invitation.businessId.toString(), role: invitation.role };
}

export async function updateTeamMember(
  businessId: string,
  memberId: string,
  actorId: string,
  updates: { role?: Role; permissions?: string[]; invitationStatus?: "ACTIVE" | "SUSPENDED" }
) {
  await connectDB();
  const membership = await Membership.findOne({
    _id: new Types.ObjectId(memberId),
    businessId: new Types.ObjectId(businessId),
  });

  if (!membership) {
    throw new AppError("NOT_FOUND", "Team member not found.", 404);
  }

  if (membership.role === "OWNER") {
    throw new AppError("FORBIDDEN", "Workspace owner role cannot be modified.", 403);
  }

  if (updates.role) membership.role = updates.role;
  if (updates.permissions) membership.permissions = updates.permissions;
  if (updates.invitationStatus) membership.invitationStatus = updates.invitationStatus;
  await membership.save();

  await recordAuditLog({
    businessId,
    actorId,
    action: "TEAM_MEMBER_UPDATED",
    resourceType: "Membership",
    resourceId: memberId,
  });

  return membership.toObject();
}

export async function removeTeamMember(businessId: string, memberId: string, actorId: string) {
  await connectDB();
  const membership = await Membership.findOne({
    _id: new Types.ObjectId(memberId),
    businessId: new Types.ObjectId(businessId),
  });

  if (!membership) {
    throw new AppError("NOT_FOUND", "Team member not found.", 404);
  }

  if (membership.role === "OWNER") {
    throw new AppError("FORBIDDEN", "Workspace owner cannot be removed.", 403);
  }

  await Membership.deleteOne({ _id: membership._id });

  await recordAuditLog({
    businessId,
    actorId,
    action: "TEAM_MEMBER_REMOVED",
    resourceType: "Membership",
    resourceId: memberId,
  });

  return { removed: true };
}
