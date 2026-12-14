"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  Activity,
  Ban,
  Building2,
  CheckCheck,
  CheckCircle2,
  DollarSign,
  ExternalLink,
  FolderTree,
  Globe,
  Inbox,
  LayoutDashboard,
  LogOut,
  Mail,
  MailOpen,
  Menu,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ModeToggle } from "@/components/mode-toggle";
import { AdminFinancePanel } from "@/components/admin/admin-finance-panel";
import { cn } from "@/lib/utils";

interface AdminOverviewData {
  stats: {
    totalUsers: number;
    verifiedUsers: number;
    totalBusinesses: number;
    totalCustomDomains: number;
    saasRevenueMinor: number;
    unreadMessages: number;
  };
  industryBreakdown: Array<{ industry: string; count: number }>;
  planBreakdown: Array<{ planId: string; count: number }>;
  users: Array<{
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    providers: string[];
    systemRole: string;
    status: "ACTIVE" | "SUSPENDED";
    createdAt: string;
    lastLoginAt?: string;
  }>;
  businesses: Array<{
    id: string;
    name: string;
    slug: string;
    industry: string;
    planId: string;
    websiteStatus: string;
    createdAt: string;
  }>;
  domains: Array<{
    id: string;
    domain: string;
    status: string;
    isPrimary: boolean;
    businessName: string;
    createdAt: string;
  }>;
  contacts: Array<{
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    emailStatus: string;
    isRead: boolean;
    createdAt: string;
  }>;
}

interface AdminCategoryItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  accentColor: string;
  isBuiltIn: boolean;
  isActive: boolean;
  businessCount: number;
  defaultServiceCount: number;
  templateId: string | null;
}

type AdminTab = "overview" | "finance" | "users" | "businesses" | "categories" | "messages" | "analytics";

export default function AdminDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [bizSearch, setBizSearch] = useState("");
  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");
  const [newCatColor, setNewCatColor] = useState("#2563EB");
  const [savingCategory, setSavingCategory] = useState(false);

  const fetchOverview = useCallback(async () => {
    const [overviewRes, catRes] = await Promise.all([
      apiFetch<AdminOverviewData>("/api/admin/overview"),
      apiFetch<{ categories: AdminCategoryItem[] }>("/api/admin/categories").catch(() => ({
        categories: [],
      })),
    ]);
    return { overviewRes, categories: catRes.categories };
  }, []);

  useEffect(() => {
    let active = true;
    fetchOverview()
      .then((res) => {
        if (active) {
          setData(res.overviewRes);
          setCategories(res.categories);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Access denied");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchOverview]);

  async function refreshOverview() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOverview();
      setData(res.overviewRes);
      setCategories(res.categories);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Access denied");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setSavingCategory(true);
    try {
      await apiFetch("/api/admin/categories", {
        method: "POST",
        body: JSON.stringify({
          name: newCatName.trim(),
          description: newCatDesc.trim(),
          accentColor: newCatColor,
        }),
      });
      const catRes = await apiFetch<{ categories: AdminCategoryItem[] }>("/api/admin/categories");
      setCategories(catRes.categories);
      setNewCatName("");
      setNewCatDesc("");
      toast.success("Category created");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to create category");
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleToggleCategory(cat: AdminCategoryItem) {
    setUpdatingId(cat.id);
    try {
      await apiFetch("/api/admin/categories", {
        method: "PATCH",
        body: JSON.stringify({ id: cat.id, isActive: !cat.isActive }),
      });
      const catRes = await apiFetch<{ categories: AdminCategoryItem[] }>("/api/admin/categories");
      setCategories(catRes.categories);
      toast.success(cat.isActive ? "Category hidden" : "Category enabled");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Update failed");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDeleteCategory(id: string) {
    setUpdatingId(id);
    try {
      await apiFetch(`/api/admin/categories?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      setCategories((prev) => prev.filter((c) => c.id !== id));
      toast.success("Category removed");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Delete failed");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleSignOut() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      router.push("/sign-in");
      router.refresh();
    } catch {
      toast.error("Failed to sign out");
    }
  }

  async function toggleUserStatus(userId: string, currentStatus: "ACTIVE" | "SUSPENDED") {
    const nextStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setUpdatingId(userId);
    try {
      await apiFetch("/api/admin/overview", {
        method: "PATCH",
        body: JSON.stringify({ userId, status: nextStatus }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)),
            }
          : prev
      );
      toast.success(nextStatus === "SUSPENDED" ? "User suspended" : "User activated");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update user status");
    } finally {
      setUpdatingId(null);
    }
  }

  async function toggleRead(messageId: string, isRead: boolean) {
    setUpdatingId(messageId);
    try {
      await apiFetch("/api/admin/overview", {
        method: "PATCH",
        body: JSON.stringify({ messageId, isRead }),
      });
      setData((prev) => {
        if (!prev) return prev;
        const contacts = prev.contacts.map((c) => (c.id === messageId ? { ...c, isRead } : c));
        return {
          ...prev,
          contacts,
          stats: {
            ...prev.stats,
            unreadMessages: contacts.filter((c) => !c.isRead).length,
          },
        };
      });
      toast.success(isRead ? "Marked as read" : "Marked as unread");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update message");
    } finally {
      setUpdatingId(null);
    }
  }

  async function markAllRead() {
    setUpdatingId("all");
    try {
      await apiFetch("/api/admin/overview", {
        method: "PATCH",
        body: JSON.stringify({ markAllRead: true }),
      });
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          contacts: prev.contacts.map((c) => ({ ...c, isRead: true })),
          stats: { ...prev.stats, unreadMessages: 0 },
        };
      });
      toast.success("All messages marked as read");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update messages");
    } finally {
      setUpdatingId(null);
    }
  }

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return data.users;
    return data.users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [data, userSearch]);

  const filteredBusinesses = useMemo(() => {
    if (!data) return [];
    const q = bizSearch.trim().toLowerCase();
    if (!q) return data.businesses;
    return data.businesses.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q) ||
        b.industry.toLowerCase().includes(q)
    );
  }, [data, bizSearch]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid gap-4 sm:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-extrabold">Platform Admin Access Required</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error ?? "Your account does not have platform administrator permissions."}
        </p>
        <div className="mt-6 flex gap-3">
          <Link href="/">
            <Button variant="outline">Back to Startify Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const unreadCount = data.stats.unreadMessages;

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "finance", label: "Finance", icon: DollarSign },
    { id: "users", label: "Users", icon: Users, badge: data.stats.totalUsers },
    { id: "businesses", label: "Businesses & Domains", icon: Globe },
    { id: "categories", label: "Categories", icon: FolderTree, badge: categories.length },
    { id: "messages", label: "Landing & Inquiries", icon: Inbox, badge: unreadCount },
    { id: "analytics", label: "Platform Analytics", icon: Activity },
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col bg-card">
      <div className="flex h-16 items-center gap-2.5 border-b border-border/60 px-4">
        <Image src="/logo.png" alt="Startify" width={30} height={30} className="rounded-xl" />
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold tracking-tight">Startify Admin</p>
          <p className="truncate text-[11px] text-muted-foreground">Platform Administration</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileOpen(false);
              }}
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4" />
                {item.label}
              </span>
              {typeof item.badge === "number" && item.badge > 0 && (
                <Badge
                  variant={active ? "secondary" : item.id === "messages" ? "destructive" : "outline"}
                  className="h-5 min-w-[20px] justify-center px-1.5 text-[10px]"
                >
                  {item.badge}
                </Badge>
              )}
            </button>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-border/60 p-3">
        <Link href="/" target="_blank" rel="noreferrer">
          <Button variant="outline" size="sm" className="w-full justify-start">
            <ExternalLink className="mr-2 h-4 w-4" />
            View Landing Page
          </Button>
        </Link>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleSignOut()}
          className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-muted/20">
      <aside className="hidden w-64 shrink-0 border-r border-border/60 bg-card lg:block">
        {SidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 border-r border-border bg-card">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1 text-muted-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border/60 bg-background/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight capitalize">
                {navItems.find((n) => n.id === activeTab)?.label ?? "Admin"}
              </h1>
              <p className="hidden text-xs text-muted-foreground sm:block">
                Manage platform users, businesses, custom domains, and landing inquiries
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge className="hidden bg-emerald-600 text-white sm:inline-flex">
              <ShieldCheck className="mr-1 h-3 w-3" /> Super Admin
            </Badge>
            <Button variant="outline" size="sm" onClick={() => void refreshOverview()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Refresh
            </Button>
            <ModeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">
          {activeTab === "overview" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <Card className="border-border/70 shadow-sm">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-muted-foreground">Total Users</p>
                      <Users className="h-4 w-4 text-blue-600" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold">{data.stats.totalUsers}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {data.stats.verifiedUsers} verified accounts
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-border/70 shadow-sm">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-muted-foreground">Businesses</p>
                      <Building2 className="h-4 w-4 text-indigo-600" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold">{data.stats.totalBusinesses}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Active tenant sites</p>
                  </CardContent>
                </Card>

                <Card className="border-border/70 shadow-sm">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-muted-foreground">Custom Domains</p>
                      <Globe className="h-4 w-4 text-cyan-600" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold">{data.stats.totalCustomDomains}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Connected domains</p>
                  </CardContent>
                </Card>

                <Card className="border-border/70 shadow-sm">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-muted-foreground">SaaS Revenue</p>
                      <DollarSign className="h-4 w-4 text-emerald-600" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold">
                      ₹{(data.stats.saasRevenueMinor / 100).toLocaleString("en-IN")}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">Captured subscriptions</p>
                  </CardContent>
                </Card>

                <Card className="border-border/70 shadow-sm">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-muted-foreground">Unread Inquiries</p>
                      <Inbox className="h-4 w-4 text-amber-500" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold">{unreadCount}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {data.contacts.length} total submissions
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="border-border/70 shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-base">Recent Users</CardTitle>
                      <CardDescription>Newest accounts on Startify</CardDescription>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setActiveTab("users")}>
                      Manage all
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {data.users.slice(0, 5).map((u) => (
                      <div
                        key={u.id}
                        className="flex items-center justify-between rounded-xl border border-border/60 bg-background px-3.5 py-2.5 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{u.name}</p>
                          <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={u.status === "ACTIVE" ? "secondary" : "destructive"} className="text-[10px]">
                            {u.status}
                          </Badge>
                          <Badge variant={u.emailVerified ? "default" : "outline"} className="text-[10px]">
                            {u.emailVerified ? "Verified" : "Unverified"}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card className="border-border/70 shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-base">Landing Page & Inquiries</CardTitle>
                      <CardDescription>Public pages and recent contact leads</CardDescription>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setActiveTab("messages")}>
                      Open inbox
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <Link href="/" target="_blank" rel="noreferrer">
                        <Button size="sm" variant="outline">
                          <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Landing Page
                        </Button>
                      </Link>
                      <Link href="/contact" target="_blank" rel="noreferrer">
                        <Button size="sm" variant="outline">
                          <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Contact Page
                        </Button>
                      </Link>
                      <Link href="/terms" target="_blank" rel="noreferrer">
                        <Button size="sm" variant="outline">
                          <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Terms & Policies
                        </Button>
                      </Link>
                    </div>
                    {data.contacts.slice(0, 3).map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-border/60 bg-background p-3 text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{c.subject}</span>
                          {!c.isRead && <Badge variant="destructive" className="text-[10px]">Unread</Badge>}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {c.name} ({c.email})
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {activeTab === "finance" && <AdminFinancePanel />}

          {activeTab === "users" && (
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">Platform Users ({filteredUsers.length})</CardTitle>
                  <CardDescription>Search, inspect, suspend, or reactivate user accounts</CardDescription>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name or email..."
                    className="pl-9"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2.5">
                  {filteredUsers.map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-border/60 bg-background p-3.5 text-sm sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{u.name}</p>
                          <Badge variant="outline" className="text-[10px]">{u.systemRole}</Badge>
                          <Badge variant={u.emailVerified ? "default" : "outline"} className="text-[10px]">
                            {u.emailVerified ? "Verified" : "Pending"}
                          </Badge>
                          <Badge variant={u.status === "ACTIVE" ? "secondary" : "destructive"} className="text-[10px]">
                            {u.status}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {u.email} • Joined {new Date(u.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {u.systemRole !== "SUPER_ADMIN" && (
                          <Button
                            size="sm"
                            variant={u.status === "ACTIVE" ? "outline" : "default"}
                            disabled={updatingId === u.id}
                            onClick={() => void toggleUserStatus(u.id, u.status)}
                          >
                            {u.status === "ACTIVE" ? (
                              <>
                                <Ban className="mr-1.5 h-3.5 w-3.5 text-destructive" /> Suspend
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> Activate
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === "businesses" && (
            <div className="space-y-6">
              <Card className="border-border/70 shadow-sm">
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-base">Tenant Businesses ({filteredBusinesses.length})</CardTitle>
                    <CardDescription>All businesses, plans, and public storefront sites</CardDescription>
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={bizSearch}
                      onChange={(e) => setBizSearch(e.target.value)}
                      placeholder="Filter businesses or slugs..."
                      className="pl-9"
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {filteredBusinesses.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-border/60 bg-background p-3.5 text-sm sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{b.name}</span>
                          <Badge variant="outline" className="text-[10px]">{b.planId}</Badge>
                          <Badge variant={b.websiteStatus === "PUBLISHED" ? "default" : "secondary"} className="text-[10px]">
                            {b.websiteStatus}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Industry: {b.industry} • /site/{b.slug}
                        </p>
                      </div>
                      <Link href={`/site/${b.slug}`} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="outline">
                          <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Visit Site
                        </Button>
                      </Link>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-border/70 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base">Connected Custom Domains ({data.domains.length})</CardTitle>
                  <CardDescription>Multi-tenant domain mappings across Startify</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {data.domains.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No custom domains connected yet.</p>
                  ) : (
                    data.domains.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between rounded-xl border border-border/60 bg-background p-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold">{d.domain}</p>
                          <p className="text-xs text-muted-foreground">Business: {d.businessName}</p>
                        </div>
                        <Badge variant={d.status === "VERIFIED" ? "default" : "outline"}>
                          {d.status}
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "categories" && (
            <div className="space-y-6">
              <Card className="border-border/70 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base">Add Platform Category</CardTitle>
                  <CardDescription>
                    Create custom Startify categories or manage existing industry directories
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateCategory} className="grid gap-3 sm:grid-cols-4">
                    <Input
                      required
                      placeholder="Category name (e.g. Dental Studio)"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                    />
                    <Input
                      placeholder="Short description..."
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      className="sm:col-span-2"
                    />
                    <div className="flex gap-2">
                      <Input
                        type="color"
                        value={newCatColor}
                        onChange={(e) => setNewCatColor(e.target.value)}
                        className="w-12 p-1"
                        title="Category accent color"
                      />
                      <Button type="submit" disabled={savingCategory} className="flex-1">
                        <Plus className="mr-1.5 h-4 w-4" />
                        Add Category
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((cat) => (
                  <Card key={cat.id} className="border-border/70 shadow-sm">
                    <CardContent className="space-y-3 p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full"
                            style={{ backgroundColor: cat.accentColor }}
                          />
                          <div>
                            <h3 className="font-bold text-sm">{cat.name}</h3>
                            <p className="font-mono text-[11px] text-muted-foreground">{cat.slug}</p>
                          </div>
                        </div>
                        <Badge variant={cat.isActive ? "default" : "secondary"} className="text-[10px]">
                          {cat.isActive ? "Active" : "Hidden"}
                        </Badge>
                      </div>

                      {cat.description && (
                        <p className="line-clamp-2 text-xs text-muted-foreground">{cat.description}</p>
                      )}

                      <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                        <Badge variant="outline">{cat.businessCount} businesses</Badge>
                        {cat.defaultServiceCount > 0 && (
                          <Badge variant="outline">{cat.defaultServiceCount} default programs</Badge>
                        )}
                        {cat.templateId && <Badge variant="outline">Template: {cat.templateId}</Badge>}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setBizSearch(cat.slug);
                            setActiveTab("businesses");
                          }}
                          className="h-7 rounded-lg text-xs"
                        >
                          View Businesses
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={updatingId === cat.id}
                          onClick={() => void handleToggleCategory(cat)}
                          className="h-7 rounded-lg text-xs"
                        >
                          {cat.isActive ? "Disable" : "Enable"}
                        </Button>
                        {!cat.isBuiltIn && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={updatingId === cat.id}
                            onClick={() => void handleDeleteCategory(cat.id)}
                            className="h-7 rounded-lg text-xs text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {activeTab === "messages" && (
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-base">Landing Page & Contact Inquiries</CardTitle>
                  <CardDescription>Messages submitted through the public Startify contact page</CardDescription>
                </div>
                {unreadCount > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={updatingId === "all"}
                    onClick={() => void markAllRead()}
                  >
                    <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
                    Mark all read
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                {data.contacts.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No contact inquiries yet.</p>
                ) : (
                  data.contacts.map((c) => (
                    <div
                      key={c.id}
                      className={cn(
                        "rounded-xl border p-4 text-sm transition-colors",
                        c.isRead ? "border-border/60 bg-background" : "border-blue-500/40 bg-blue-500/5"
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{c.subject}</span>
                          {!c.isRead && <Badge variant="destructive" className="text-[10px]">Unread</Badge>}
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={updatingId === c.id}
                          onClick={() => void toggleRead(c.id, !c.isRead)}
                        >
                          {c.isRead ? (
                            <>
                              <Mail className="mr-1.5 h-3.5 w-3.5" /> Mark unread
                            </>
                          ) : (
                            <>
                              <MailOpen className="mr-1.5 h-3.5 w-3.5" /> Mark read
                            </>
                          )}
                        </Button>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        From {c.name} ({c.email}) • {new Date(c.createdAt).toLocaleString()}
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm">{c.message}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "analytics" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="border-border/70 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base">Industry Distribution</CardTitle>
                  <CardDescription>Workspaces grouped by industry</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {data.industryBreakdown.map((item) => {
                    const pct = Math.max(
                      6,
                      Math.round((item.count / Math.max(1, data.stats.totalBusinesses)) * 100)
                    );
                    return (
                      <div key={item.industry} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium">
                          <span className="capitalize">{item.industry.replace(/_/g, " ")}</span>
                          <span>{item.count}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              <Card className="border-border/70 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base">Plan Distribution</CardTitle>
                  <CardDescription>Active subscriptions by tier</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {data.planBreakdown.map((item) => {
                    const pct = Math.max(
                      6,
                      Math.round((item.count / Math.max(1, data.stats.totalBusinesses)) * 100)
                    );
                    return (
                      <div key={item.planId} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium">
                          <span>{item.planId}</span>
                          <span>{item.count}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
