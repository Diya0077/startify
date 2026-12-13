import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  CreditCard,
  FileWarning,
  Globe,
  Kanban,
  Sparkles,
  Users,
} from "lucide-react";
import { formatMoney } from "@/lib/money";
import { resolveTenantContext } from "@/server/auth/tenant";
import { getDashboardOverview } from "@/server/services/analytics.service";
import { OverviewChart } from "@/components/dashboard/overview-chart";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function DashboardOverviewPage({
  params,
}: {
  params: Promise<{ uid: string }>;
}) {
  const { uid } = await params;
  const ctx = await resolveTenantContext();
  if (!ctx) redirect("/onboarding");

  const baseHref = `/u/${uid}/dashboard`;
  const overview = await getDashboardOverview(ctx.businessId);
  const { kpis, recentActivities, topServices } = overview;
  const term = ctx.industryConfig.terminology;
  const firstName = ctx.user.name.split(" ")[0] || ctx.user.name;

  const statCards = [
    {
      title: "Total Revenue",
      value: formatMoney(kpis.revenueMinor, ctx.business.currency),
      sub: "Verified customer payments",
      icon: CreditCard,
      iconBg: "bg-blue-500/12 text-blue-600 dark:bg-blue-500/20 dark:text-sky-400",
      href: `${baseHref}/payments`,
    },
    {
      title: `Total ${term.customerPlural}`,
      value: String(kpis.totalCustomers),
      sub: `+${kpis.newCustomers30d} in last 30d`,
      icon: Users,
      iconBg: "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400",
      href: `${baseHref}/customers`,
    },
    {
      title: `Total ${term.bookingPlural}`,
      value: String(kpis.totalBookings),
      sub: `${kpis.todaysBookings} scheduled today`,
      icon: CalendarClock,
      iconBg: "bg-violet-500/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400",
      href: `${baseHref}/bookings`,
    },
    {
      title: "Outstanding Invoices",
      value: formatMoney(kpis.pendingPaymentsMinor, ctx.business.currency),
      sub: `${kpis.pendingInvoicesCount} open invoice(s)`,
      icon: FileWarning,
      iconBg: "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400",
      href: `${baseHref}/invoices`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting Banner Matching Executive SaaS Layout */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome back, {firstName} 👋
            </h1>
            <Badge variant="secondary">{ctx.industryConfig.name}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s what&apos;s happening with <strong>{ctx.business.name}</strong> today.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`${baseHref}/bookings`}
            className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90"
          >
            + New {term.bookingLabel}
          </Link>
          <Link
            href={`${baseHref}/invoices`}
            className="inline-flex h-9 items-center rounded-xl border border-border bg-background px-4 text-xs font-semibold transition hover:bg-muted"
          >
            Create Invoice
          </Link>
        </div>
      </div>

      {/* 4 Top KPI Cards with Icon Orbs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.title} href={card.href}>
              <Card className="h-full border-border/70 bg-card/90 shadow-2xs transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                <CardContent className="flex items-center gap-4 p-5">
                  <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${card.iconBg}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">{card.title}</p>
                    <p className="mt-0.5 truncate text-2xl font-bold tracking-tight">{card.value}</p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{card.sub}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* 2-Column Main Workspace Row: Revenue Overview Chart | Recent Activity Feed */}
      <div className="grid gap-6 lg:grid-cols-[1.65fr_1fr]">
        <OverviewChart
          data={overview.revenueTrend}
          currency={ctx.business.currency}
          bookingLabel={term.bookingPlural}
        />

        <Card className="flex flex-col border-border/70">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Recent Activity</CardTitle>
              <CardDescription>Latest CRM, booking & invoice events</CardDescription>
            </div>
            <Link
              href={`${baseHref}/leads`}
              className="text-xs font-semibold text-primary hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="flex-1">
            {recentActivities.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                Activity will appear here as leads, bookings, and invoices come in.
              </p>
            ) : (
              <div className="space-y-3.5">
                {recentActivities.slice(0, 6).map((act) => (
                  <div
                    key={act.id}
                    className="flex items-start justify-between gap-3 border-b border-border/50 pb-3 last:border-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Activity className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">{act.title}</p>
                        {act.description && (
                          <p className="truncate text-[11px] text-muted-foreground">{act.description}</p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {new Date(act.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 3-Column Bottom Cards: Growth & Leads | Playbook & Site | Top Services */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="flex flex-col justify-between border-border/70">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-primary">
                <Sparkles className="h-4 w-4" /> AI & Lead Pipeline
              </div>
              <Badge variant="outline" className="text-[11px]">
                {kpis.totalLeads} Active Leads
              </Badge>
            </div>
            <CardDescription>
              Draft website copy, reply templates, and manage incoming leads in your Kanban pipeline.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 pt-0">
            <Link
              href={`${baseHref}/growth`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary/10 px-3 text-xs font-semibold text-primary hover:bg-primary/15"
            >
              <Sparkles className="h-3.5 w-3.5" /> Open AI Growth Hub
            </Link>
            <Link
              href={`${baseHref}/leads`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"
            >
              <Kanban className="h-3.5 w-3.5" /> Leads Kanban
            </Link>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-border/70">
          <div className="relative h-28 w-full">
            <Image
              src={ctx.industryConfig.imageUrl}
              alt={ctx.industryConfig.name}
              fill
              sizes="(max-width: 1024px) 100vw, 33vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/45 to-transparent" />
            <div className="absolute bottom-2.5 left-4">
              <Badge className="bg-primary text-primary-foreground">
                {ctx.industryConfig.name}
              </Badge>
            </div>
          </div>
          <CardHeader className="pb-2 pt-3">
            <CardTitle className="text-sm">Public Storefront & Playbook</CardTitle>
            <CardDescription className="line-clamp-2 text-xs">
              {ctx.industryConfig.shortDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between pt-1">
            <Link
              href={`/site/${ctx.business.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <Globe className="h-3.5 w-3.5" /> /site/{ctx.business.slug}{" "}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href={`${baseHref}/website`}
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Edit in Elementor →
            </Link>
          </CardContent>
        </Card>

        <Card className="border-border/70">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base">Top {term.servicePlural}</CardTitle>
              <CardDescription>Ranked by confirmed bookings</CardDescription>
            </div>
            <Link href={`${baseHref}/services`} className="text-xs font-semibold text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {topServices.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No {term.bookingPlural.toLowerCase()} recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {topServices.map((svc) => (
                  <div
                    key={svc.serviceId}
                    className="flex items-center justify-between rounded-xl border border-border/60 p-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-xs">{svc.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {svc.category} · {svc.bookingsCount} booking(s)
                      </p>
                    </div>
                    <span className="text-xs font-bold">
                      {formatMoney(svc.revenueMinor, ctx.business.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
