"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  BarChart3,
  Bell,
  BriefcaseBusiness,
  CalendarClock,
  Check,
  ChevronsUpDown,
  CreditCard,
  Crown,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Star,
  Users,
  UsersRound,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { IndustryId } from "@/lib/constants/industries";
import type { PlanId } from "@/lib/constants/plans";
import type { Role } from "@/lib/constants/permissions";
import { ModeToggle } from "@/components/mode-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface DashboardShellProps {
  user: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
    emailVerified: boolean;
    isPlatformAdmin: boolean;
  };
  business: {
    id: string;
    name: string;
    slug: string;
    industry: IndustryId;
    logo?: string;
    currency: string;
    timezone: string;
  };
  industryTerminology: {
    staffPlural: string;
    servicePlural: string;
    bookingPlural: string;
    customerPlural: string;
  };
  role: Role;
  planId: PlanId;
  unreadNotifications?: number;
  canCreateWorkspace: boolean;
  workspaces: Array<{
    businessId: string;
    name: string;
    slug: string;
    industry: IndustryId;
    role: Role;
  }>;
  children: React.ReactNode;
}

export function DashboardShell({
  user,
  business,
  industryTerminology,
  role,
  planId,
  unreadNotifications = 0,
  canCreateWorkspace,
  workspaces,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const baseHref = `/u/${user.id}/dashboard`;

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifications, setNotifications] = useState<
    Array<{ id: string; subject: string; createdAt: string; readAt?: string }>
  >([]);
  const [unreadCount, setUnreadCount] = useState(unreadNotifications);

  const navItems = useMemo(
    () => [
      { label: "Overview", href: baseHref, icon: LayoutDashboard },
      { label: "Website", href: `${baseHref}/website`, icon: Globe },
      { label: "Reviews", href: `${baseHref}/reviews`, icon: Star },
      { label: industryTerminology.customerPlural || "Customers", href: `${baseHref}/customers`, icon: Users },
      { label: "Leads", href: `${baseHref}/leads`, icon: Kanban },
      { label: industryTerminology.bookingPlural || "Bookings", href: `${baseHref}/bookings`, icon: CalendarClock },
      { label: industryTerminology.servicePlural || "Services", href: `${baseHref}/services`, icon: BriefcaseBusiness },
      { label: "Courses (LMS)", href: `${baseHref}/courses`, icon: GraduationCap },
      { label: "Invoices", href: `${baseHref}/invoices`, icon: FileText },
      { label: "Payments", href: `${baseHref}/payments`, icon: CreditCard },
      { label: "Team & Staff", href: `${baseHref}/team`, icon: UsersRound },
      { label: "Analytics", href: `${baseHref}/analytics`, icon: BarChart3 },
      { label: "Growth Hub", href: `${baseHref}/growth`, icon: Sparkles },
      { label: "Settings", href: `${baseHref}/settings`, icon: Settings },
    ],
    [baseHref, industryTerminology]
  );

  const activeNav = navItems.find((item) =>
    item.href === baseHref ? pathname === baseHref : pathname.startsWith(item.href)
  );
  const pageTitle = activeNav?.label ?? "Dashboard";

  const filteredNav = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return navItems.slice(0, 6);
    return navItems.filter((n) => n.label.toLowerCase().includes(q));
  }, [navItems, quickQuery]);

  async function handleSwitchWorkspace(targetId: string) {
    if (targetId === business.id) {
      setWsOpen(false);
      return;
    }
    setSwitching(true);
    try {
      await apiFetch("/api/workspaces/switch", {
        method: "POST",
        body: JSON.stringify({ businessId: targetId }),
      });
      setWsOpen(false);
      toast.success("Switched workspace");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not switch workspace");
    } finally {
      setSwitching(false);
    }
  }

  async function handleLogout() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      router.push("/sign-in");
      router.refresh();
    } catch {
      toast.error("Failed to sign out");
    }
  }

  async function toggleNotifications() {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      try {
        const res = await apiFetch<{
          items: Array<{ id: string; subject: string; createdAt: string; readAt?: string }>;
        }>("/api/notifications");
        setNotifications(res.items);
        setUnreadCount(res.items.filter((n) => !n.readAt).length);
      } catch {
        // ignore
      }
    }
  }

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  function renderSidebarInner(compact: boolean) {
    return (
      <div className={cn("flex h-full flex-col gap-4", compact ? "p-2.5" : "p-4")}>
        {/* Brand Row */}
        <div className={cn("flex items-center px-1", compact ? "justify-center" : "justify-between")}>
          <Link href={baseHref} className="flex items-center gap-2.5" title="Startify Overview">
            <Image src="/logo.png" alt="Startify" width={30} height={30} className="rounded-lg shrink-0" />
            {!compact && (
              <span className="bg-linear-to-r from-blue-600 via-sky-500 to-cyan-400 bg-clip-text text-lg font-black tracking-tight text-transparent">
                Startify
              </span>
            )}
          </Link>
          {!compact && (
            <Badge variant="outline" className="text-[10px] font-semibold uppercase">
              {planId}
            </Badge>
          )}
        </div>

        {/* Workspace Switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setWsOpen((v) => !v)}
            disabled={switching}
            title={business.name}
            className={cn(
              "flex w-full cursor-pointer items-center rounded-xl border border-border/70 bg-muted/40 text-left text-sm transition hover:border-primary/40 hover:bg-muted/70",
              compact ? "justify-center p-2" : "justify-between gap-2 px-3 py-2"
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {business.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={business.logo}
                  alt={business.name}
                  className="h-7 w-7 shrink-0 rounded-lg border border-border object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-xs font-bold text-primary">
                  {business.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              {!compact && (
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-foreground">{business.name}</div>
                  <div className="truncate text-[10px] text-muted-foreground">
                    {business.industry} · {role}
                  </div>
                </div>
              )}
            </div>
            {!compact && <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
          </button>

          {wsOpen && (
            <div
              className={cn(
                "absolute top-full z-40 mt-1.5 rounded-xl border border-border bg-popover p-1.5 shadow-xl",
                compact ? "left-0 w-56" : "left-0 right-0"
              )}
            >
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Workspaces
              </div>
              {workspaces.map((ws) => (
                <button
                  key={ws.businessId}
                  type="button"
                  onClick={() => handleSwitchWorkspace(ws.businessId)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-muted"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{ws.name}</div>
                    <div className="text-[10px] text-muted-foreground">{ws.role}</div>
                  </div>
                  {ws.businessId === business.id && <Check className="h-3.5 w-3.5 text-primary" />}
                </button>
              ))}
              <div className="mt-1 border-t border-border pt-1">
                {canCreateWorkspace ? (
                  <Link
                    href="/onboarding"
                    onClick={() => setWsOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-primary hover:bg-primary/10"
                  >
                    <Plus className="h-3.5 w-3.5" /> New workspace
                  </Link>
                ) : (
                  <Link
                    href={`${baseHref}/settings?tab=billing`}
                    onClick={() => setWsOpen(false)}
                    className="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-amber-500 hover:bg-amber-500/10"
                  >
                    <span className="flex items-center gap-1.5">
                      <Crown className="h-3.5 w-3.5" /> More workspaces
                    </span>
                    <span className="text-[10px] uppercase">Upgrade</span>
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="invisible-scroll flex-1 space-y-1 overflow-y-auto pr-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === baseHref ? pathname === baseHref : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                onClick={() => setMobileNavOpen(false)}
                className={cn(
                  "flex items-center rounded-xl text-sm font-medium transition-colors",
                  compact ? "justify-center p-2.5" : "gap-3 px-3 py-2",
                  active
                    ? "bg-blue-500/12 text-blue-600 dark:bg-blue-500/20 dark:text-sky-400"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!compact && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}

          {user.isPlatformAdmin && (
            <Link
              href="/admin"
              title="Admin Console"
              onClick={() => setMobileNavOpen(false)}
              className={cn(
                "mt-2 flex items-center rounded-xl border border-primary/25 bg-primary/5 text-sm font-semibold text-primary hover:bg-primary/10",
                compact ? "justify-center p-2.5" : "gap-3 px-3 py-2"
              )}
            >
              <Shield className="h-4 w-4 shrink-0" />
              {!compact && <span>Admin Console</span>}
            </Link>
          )}
        </nav>

        {/* Bottom Plan Card (only expanded) + Public Site & Red Logout */}
        <div className="space-y-3 border-t border-border/70 pt-3">
          {!compact && (
            <Link
              href={`${baseHref}/settings?tab=billing`}
              className="block rounded-xl border border-blue-500/20 bg-blue-500/5 px-3 py-2.5 transition hover:border-blue-500/40 hover:bg-blue-500/10"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                  <Crown className="h-3.5 w-3.5" />
                  {planId === "FREE" ? "Free Plan" : `${planId.charAt(0)}${planId.slice(1).toLowerCase()} Plan`}
                </span>
                <span className="text-[10px] font-semibold text-blue-600 dark:text-sky-400">
                  {planId === "FREE" ? "Upgrade →" : "Manage →"}
                </span>
              </div>
            </Link>
          )}

          <div className={cn("flex items-center", compact ? "flex-col gap-2" : "gap-2")}>
            <Link
              href={`/site/${business.slug}`}
              target="_blank"
              title="Open Public Website"
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg border border-border/70 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground",
                compact ? "h-9 w-9" : "flex-1 px-2.5 py-2"
              )}
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              {!compact && <span>Public Site</span>}
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="cursor-pointer text-rose-500 hover:bg-rose-500/10 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4 text-rose-500" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-muted/20 text-foreground dark:bg-background">
      {/* Desktop Collapsible Sidebar (lg and up only) */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border/70 bg-sidebar transition-all duration-200 lg:block",
          sidebarCollapsed ? "w-[74px]" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">{renderSidebarInner(sidebarCollapsed)}</div>
      </aside>

      {/* Mobile & Tablet Drawer Sheet (always full labels) */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-72 p-0">
          {renderSidebarInner(false)}
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 min-h-16 shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-background/90 px-4 backdrop-blur-xl sm:px-6 print:hidden">
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Drawer Trigger (< lg) */}
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="cursor-pointer lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </Button>

            {/* Desktop Sidebar Collapse Toggle (lg and up ONLY) */}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="hidden cursor-pointer text-muted-foreground hover:text-foreground lg:inline-flex"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar to icons"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </Button>

            <div className="flex items-center gap-2.5">
              <span className="text-base font-bold tracking-tight text-foreground">{pageTitle}</span>
              <span className="hidden text-xs text-muted-foreground sm:inline">·</span>
              <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
                {business.name} ({business.currency})
              </span>
            </div>
          </div>

          <div className="relative flex items-center gap-2.5">
            {/* Quick Navigation Search (Desktop/Tablet) */}
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search anything..."
                value={quickQuery}
                onFocus={() => setQuickOpen(true)}
                onBlur={() => setTimeout(() => setQuickOpen(false), 180)}
                onChange={(e) => {
                  setQuickQuery(e.target.value);
                  setQuickOpen(true);
                }}
                className="h-8.5 w-52 rounded-full bg-muted/40 pl-8 text-xs lg:w-64"
              />
              {quickOpen && filteredNav.length > 0 && (
                <div className="absolute right-0 top-10 z-40 w-64 rounded-xl border border-border bg-popover p-1.5 shadow-xl">
                  {filteredNav.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setQuickOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-muted"
                      >
                        <Icon className="h-3.5 w-3.5 text-primary" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {!user.emailVerified && (
              <Link href={`/verify-email?email=${encodeURIComponent(user.email)}`}>
                <Badge
                  variant="outline"
                  className="hidden border-amber-500/40 text-amber-500 hover:bg-amber-500/10 sm:inline-flex"
                >
                  Verify email OTP
                </Badge>
              </Link>
            )}

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="relative cursor-pointer rounded-full"
              onClick={toggleNotifications}
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white shadow-xs ring-2 ring-background">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Button>

            <ModeToggle />

            {/* Top-Right Profile Pill */}
            <Link
              href={`${baseHref}/settings?tab=account`}
              className="hidden items-center gap-2 rounded-full border border-border/70 bg-muted/30 py-1 pl-1 pr-3 transition hover:bg-muted sm:inline-flex"
            >
              {user.avatar || business.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatar || business.logo}
                  alt={user.name}
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                  {initials}
                </div>
              )}
              <div className="leading-tight">
                <p className="text-xs font-semibold text-foreground">{user.name}</p>
                <p className="text-[10px] text-muted-foreground">{role}</p>
              </div>
            </Link>

            {notifOpen && (
              <div className="absolute right-0 top-11 z-40 w-80 rounded-xl border border-border bg-popover p-3 shadow-xl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold">Notifications</span>
                  <button
                    type="button"
                    className="cursor-pointer text-[11px] text-primary hover:underline"
                    onClick={async () => {
                      await apiFetch("/api/notifications", { method: "PATCH" }).catch(() => null);
                      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
                      setUnreadCount(0);
                    }}
                  >
                    Mark all read
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">No notifications yet.</p>
                ) : (
                  <ul className="max-h-60 space-y-2 overflow-y-auto">
                    {notifications.map((n) => (
                      <li
                        key={n.id}
                        className={cn(
                          "rounded-lg border p-2 text-xs",
                          !n.readAt
                            ? "border-blue-500/35 bg-blue-500/5"
                            : "border-border/60"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium">{n.subject}</p>
                          {!n.readAt && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                          )}
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          {new Date(n.createdAt).toLocaleString()}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 pb-10 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
