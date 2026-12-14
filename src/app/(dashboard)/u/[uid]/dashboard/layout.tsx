import { redirect } from "next/navigation";
import { Types } from "mongoose";
import { getAuthenticatedSession } from "@/server/auth/session";
import { resolveTenantContext } from "@/server/auth/tenant";
import { connectDB } from "@/server/db/mongoose";
import { Notification } from "@/server/models";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default async function UserDashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ uid: string }>;
}) {
  const { uid } = await params;
  const auth = await getAuthenticatedSession();
  if (!auth) {
    redirect("/api/auth/clear-session?next=/sign-in");
  }

  if (auth.user.isPlatformAdmin) {
    redirect("/admin");
  }
  if (auth.user.systemRole === "LEARNER") {
    redirect("/learn");
  }

  if (auth.userId !== uid) {
    redirect(`/u/${auth.userId}/dashboard`);
  }

  const ctx = await resolveTenantContext();
  if (!ctx) {
    redirect("/onboarding");
  }

  await connectDB();
  const unreadNotifications = await Notification.countDocuments({
    businessId: new Types.ObjectId(ctx.business.id),
    channel: "IN_APP",
    readAt: { $exists: false },
  }).catch(() => 0);

  return (
    <DashboardShell
      unreadNotifications={unreadNotifications}
      user={{
        id: ctx.user.id,
        name: ctx.user.name,
        email: ctx.user.email,
        avatar: ctx.user.avatar,
        emailVerified: ctx.user.emailVerified,
        isPlatformAdmin: ctx.user.isPlatformAdmin,
      }}
      business={{
        id: ctx.business.id,
        name: ctx.business.name,
        slug: ctx.business.slug,
        industry: ctx.business.industry,
        logo: ctx.business.logo,
        currency: ctx.business.currency,
        timezone: ctx.business.timezone,
      }}
      industryTerminology={ctx.industryConfig.terminology}
      role={ctx.role}
      planId={ctx.planId}
      canCreateWorkspace={ctx.canCreateWorkspace}
      workspaces={ctx.workspaces.map((w) => ({
        businessId: w.businessId,
        name: w.name,
        slug: w.slug,
        industry: w.industry,
        role: w.role,
      }))}
    >
      {children}
    </DashboardShell>
  );
}
