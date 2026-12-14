"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Code2,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  History,
  Loader2,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  PlayCircle,
  Printer,
  Receipt,
  Settings,
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
import {
  downloadInvoicePdf,
  generateInvoicePdfBlobUrl,
  type PdfInvoiceInput,
} from "@/lib/pdf/invoice-pdf";
import { CourseCertificateCard } from "@/components/learn/course-certificate-card";
import { EmbeddedCoursePlayer } from "@/components/learn/embedded-course-player";
import { StudentCodeCompiler } from "@/components/learn/student-code-compiler";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface LearnerEnrollmentItem {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  courseCategory?: string;
  courseThumbnail?: string;
  instructorName: string;
  totalLessons: number;
  businessId?: string;
  businessName: string;
  businessSlug: string;
  businessLogoUrl?: string;
  businessTagline?: string;
  primaryColor?: string;
  themeMode?: "light" | "dark";
  status: string;
  percentComplete: number;
  lastLessonId?: string;
  lastAccessedAt: string;
  certificateCode?: string;
  certificateIssuedAt?: string;
}

interface LearnerPurchaseInvoice extends PdfInvoiceInput {
  id: string;
}

interface LearnerPurchaseItem {
  id: string;
  courseTitle: string;
  businessName: string;
  businessLogoUrl?: string;
  primaryColor?: string;
  amountMinor: number;
  currency: string;
  method: string;
  status: string;
  createdAt: string;
  invoice?: LearnerPurchaseInvoice | null;
}

interface DashboardPayload {
  user: {
    id: string;
    name: string;
    email: string;
    systemRole: string;
  };
  profile: {
    headline?: string;
    bio?: string;
    phone?: string;
  };
  hasTechnologyCourse?: boolean;
  enrollments: LearnerEnrollmentItem[];
  purchases: LearnerPurchaseItem[];
}

type LearnerSection = "courses" | "player" | "compiler" | "certificates" | "purchases" | "profile";

const SECTION_QUERY_SLUGS: Record<LearnerSection, string> = {
  courses: "my-courses",
  player: "course-player",
  compiler: "code-compiler",
  certificates: "certificates",
  purchases: "invoices",
  profile: "profile",
};

function resolveSectionFromSearchParams(params: URLSearchParams): LearnerSection {
  if (params.has("code-compiler")) return "compiler";
  if (params.has("certificates")) return "certificates";
  if (params.has("invoices") || params.has("purchases")) return "purchases";
  if (params.has("profile")) return "profile";
  if (params.has("course-player") || params.get("courseId")) return "player";
  if (params.has("my-courses")) return "courses";
  return "courses";
}

function buildLearnSectionHref(section: LearnerSection, courseId?: string | null): string {
  const slug = SECTION_QUERY_SLUGS[section];
  if (section === "player" && courseId) {
    return `/learn?${slug}&courseId=${encodeURIComponent(courseId)}`;
  }
  return `/learn?${slug}`;
}

function mixHexColors(hexA: string, hexB: string, ratioB: number): string {
  const parse = (hex: string): [number, number, number] => {
    const clean = hex.replace("#", "").trim();
    const norm =
      clean.length === 3
        ? clean
            .split("")
            .map((c) => `${c}${c}`)
            .join("")
        : clean.padEnd(6, "0").slice(0, 6);
    const num = Number.parseInt(norm, 16);
    if (Number.isNaN(num)) return [37, 99, 235];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const r = Math.round(r1 * (1 - ratioB) + r2 * ratioB);
  const g = Math.round(g1 * (1 - ratioB) + g2 * ratioB);
  const b = Math.round(b1 * (1 - ratioB) + b2 * ratioB);
  return `#${[r, g, b].map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, "0")).join("")}`;
}

function LearnerDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCourseParam = searchParams.get("courseId");
  const activeSection = resolveSectionFromSearchParams(searchParams);

  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [selectedBusinessSlug, setSelectedBusinessSlug] = useState<string>("ALL");

  const [activeCourseId, setActiveCourseId] = useState<string | null>(initialCourseParam);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [themeOverride, setThemeOverride] = useState<"light" | "dark" | null>(null);

  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [previewPurchase, setPreviewPurchase] = useState<LearnerPurchaseItem | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);

  async function openInvoicePreview(purchase: LearnerPurchaseItem) {
    if (!purchase.invoice) return;
    setPreviewPurchase(purchase);
    setPdfBlobUrl(null);
    setPdfGenerating(true);
    try {
      const url = await generateInvoicePdfBlobUrl(purchase.invoice, {
        primaryColor: purchase.primaryColor || accent,
        businessLogoUrl: purchase.businessLogoUrl,
      });
      setPdfBlobUrl(url);
    } catch {
      toast.error("Could not render invoice preview");
    } finally {
      setPdfGenerating(false);
    }
  }

  useEffect(() => {
    let active = true;
    apiFetch<DashboardPayload>("/api/learn/dashboard")
      .then((res) => {
        if (!active) return;
        setData(res);
        setName(res.user.name || "");
        setHeadline(res.profile.headline || "");
        setPhone(res.profile.phone || "");
        setBio(res.profile.bio || "");
        setActiveCourseId((prev) => prev || res.enrollments[0]?.courseId || null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          router.replace("/learn/sign-in");
          return;
        }
        toast.error(err instanceof Error ? err.message : "Failed to load learner dashboard");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch("/api/learn/dashboard", {
        method: "PATCH",
        body: JSON.stringify({ name, headline, phone, bio }),
      });
      setData((prev) =>
        prev ? { ...prev, user: { ...prev.user, name } } : prev
      );
      toast.success("Learner profile updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/learn/sign-in");
    router.refresh();
  }

  function navigateToSection(section: LearnerSection, courseIdOverride?: string | null) {
    const nextCourseId =
      typeof courseIdOverride !== "undefined" ? courseIdOverride : activeCourseId;
    if (typeof courseIdOverride !== "undefined") {
      setActiveCourseId(courseIdOverride);
    }
    setMobileNavOpen(false);
    router.replace(buildLearnSectionHref(section, nextCourseId), { scroll: false });
  }

  function openCourseInPlayer(courseId: string) {
    navigateToSection("player", courseId);
  }

  function handlePlayerProgressUpdate(
    courseId: string,
    percentComplete: number,
    enrollmentStatus: string
  ) {
    setData((prev) =>
      prev
        ? {
            ...prev,
            enrollments: prev.enrollments.map((e) =>
              e.courseId === courseId
                ? { ...e, percentComplete, status: enrollmentStatus }
                : e
            ),
          }
        : prev
    );
  }

  const academies = useMemo(() => {
    const map = new Map<
      string,
      {
        slug: string;
        name: string;
        logoUrl?: string;
        tagline?: string;
        primaryColor: string;
        themeMode: "light" | "dark";
      }
    >();
    for (const e of data?.enrollments ?? []) {
      const key = e.businessSlug || e.businessName;
      if (!map.has(key)) {
        map.set(key, {
          slug: e.businessSlug,
          name: e.businessName,
          logoUrl: e.businessLogoUrl,
          tagline: e.businessTagline,
          primaryColor: e.primaryColor || "#2563EB",
          themeMode: e.themeMode === "dark" ? "dark" : "light",
        });
      }
    }
    return Array.from(map.values());
  }, [data]);

  const activeAcademy = useMemo(() => {
    if (selectedBusinessSlug !== "ALL") {
      return academies.find((a) => a.slug === selectedBusinessSlug) ?? academies[0] ?? null;
    }
    return academies[0] ?? null;
  }, [academies, selectedBusinessSlug]);

  const filteredEnrollments = useMemo(() => {
    const list = data?.enrollments ?? [];
    if (selectedBusinessSlug === "ALL") return list;
    return list.filter((e) => e.businessSlug === selectedBusinessSlug);
  }, [data, selectedBusinessSlug]);

  const stats = useMemo(() => {
    const completed = filteredEnrollments.filter(
      (e) => e.status === "COMPLETED" || e.percentComplete === 100
    );
    const certs = filteredEnrollments.filter((e) => Boolean(e.certificateCode));
    const avgProgress =
      filteredEnrollments.length > 0
        ? Math.round(
            filteredEnrollments.reduce((sum, e) => sum + e.percentComplete, 0) /
              filteredEnrollments.length
          )
        : 0;
    return {
      total: filteredEnrollments.length,
      completed: completed.length,
      certificates: certs.length,
      avgProgress,
    };
  }, [filteredEnrollments]);

  const continueLearning = filteredEnrollments[0] ?? null;
  const accent = activeAcademy?.primaryColor || "#2563EB";
  const isDark = (themeOverride ?? activeAcademy?.themeMode ?? "light") === "dark";
  const bannerDeep = mixHexColors(accent, "#0f172a", 0.42);
  const bannerMid = accent;
  const bannerBright = mixHexColors(accent, "#ffffff", 0.24);

  const hasTechnologyCourse = useMemo(
    () =>
      Boolean(data?.hasTechnologyCourse) ||
      (data?.enrollments ?? []).some(
        (e) => e.courseCategory?.trim().toLowerCase() === "technology"
      ),
    [data]
  );

  const navItems: Array<{
    id: LearnerSection;
    label: string;
    icon: typeof BookOpen;
    badge?: number;
  }> = [
    { id: "courses", label: "My Courses", icon: BookOpen, badge: stats.total },
    { id: "player", label: "Course Player", icon: PlayCircle },
    ...(hasTechnologyCourse
      ? [{ id: "compiler" as const, label: "Code Compiler", icon: Code2 }]
      : []),
    { id: "certificates", label: "Certificates", icon: Award, badge: stats.certificates },
    { id: "purchases", label: "Invoices & Purchases", icon: Receipt },
    { id: "profile", label: "Profile", icon: UserIcon },
  ];

  const activePageTitle =
    navItems.find((n) => n.id === activeSection)?.label ?? "Student Portal";

  const initials = (data?.user.name || "S")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" />
        Loading Student Portal...
      </div>
    );
  }

  function renderSidebarInner(compact: boolean) {
    return (
      <div className={cn("flex h-full flex-col gap-3", compact ? "p-2.5" : "px-3.5 pt-4 pb-3")}>
        {/* Brand Row */}
        <div className={cn("flex items-center px-1", compact ? "justify-center" : "justify-between")}>
          <button
            type="button"
            onClick={() => navigateToSection("courses")}
            className="flex cursor-pointer items-center gap-2.5 text-left"
            title={activeAcademy ? activeAcademy.name : "Startify Learn"}
          >
            {activeAcademy?.logoUrl ? (
              <Image
                src={activeAcademy.logoUrl}
                alt={activeAcademy.name}
                width={32}
                height={32}
                className="h-8 w-8 shrink-0 rounded-xl object-cover ring-1 ring-black/10"
                unoptimized
              />
            ) : (
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                style={{ backgroundColor: accent }}
              >
                <GraduationCap className="h-4 w-4" />
              </div>
            )}
            {!compact && (
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold tracking-tight">
                  {activeAcademy ? activeAcademy.name : "Startify Learn"}
                </div>
                <div className={cn("text-[10px]", isDark ? "text-slate-400" : "text-slate-500")}>
                  Student Portal
                </div>
              </div>
            )}
          </button>
        </div>

        {/* Academy Switcher (if multiple) */}
        {!compact && academies.length > 1 && (
          <div className="space-y-1">
            <p className={cn("px-2 text-[10px] font-semibold uppercase tracking-wider", isDark ? "text-slate-400" : "text-slate-500")}>
              Academies
            </p>
            <div className="flex flex-wrap gap-1 px-1">
              <button
                type="button"
                onClick={() => setSelectedBusinessSlug("ALL")}
                className={cn(
                  "cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition",
                  selectedBusinessSlug === "ALL"
                    ? "text-white"
                    : isDark
                      ? "bg-slate-900 text-slate-300 hover:bg-slate-800"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                )}
                style={selectedBusinessSlug === "ALL" ? { backgroundColor: accent } : undefined}
              >
                All ({data?.enrollments.length ?? 0})
              </button>
              {academies.map((a) => (
                <button
                  key={a.slug || a.name}
                  type="button"
                  onClick={() => setSelectedBusinessSlug(a.slug)}
                  className={cn(
                    "cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition",
                    selectedBusinessSlug === a.slug
                      ? "text-white"
                      : isDark
                        ? "bg-slate-900 text-slate-300 hover:bg-slate-800"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  )}
                  style={
                    selectedBusinessSlug === a.slug
                      ? { backgroundColor: a.primaryColor }
                      : undefined
                  }
                >
                  {a.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Primary Sidebar Navigation */}
        <nav className="invisible-scroll flex-1 space-y-1 overflow-y-auto pr-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToSection(item.id)}
                title={item.label}
                className={cn(
                  "flex w-full cursor-pointer items-center rounded-xl text-sm font-medium transition-colors",
                  compact ? "justify-center p-2.5" : "justify-between gap-2 px-3 py-2",
                  active
                    ? "text-white shadow-xs"
                    : isDark
                      ? "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
                style={active ? { backgroundColor: accent } : undefined}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!compact && <span className="truncate">{item.label}</span>}
                </span>
                {!compact && typeof item.badge === "number" && item.badge > 0 && (
                  <Badge
                    variant="secondary"
                    className={cn(
                      "h-5 min-w-[20px] justify-center px-1.5 text-[10px]",
                      active && "bg-white/20 text-white"
                    )}
                  >
                    {item.badge}
                  </Badge>
                )}
              </button>
            );
          })}

          {/* Quick Jump Enrolled Courses */}
          {!compact && filteredEnrollments.length > 0 && (
            <div className="pt-4">
              <p
                className={cn(
                  "mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider",
                  isDark ? "text-slate-400" : "text-slate-500"
                )}
              >
                Quick Play Courses
              </p>
              <div className="space-y-1">
                {filteredEnrollments.slice(0, 6).map((c) => {
                  const playingThis =
                    activeSection === "player" && activeCourseId === c.courseId;
                  return (
                    <button
                      key={c.enrollmentId}
                      type="button"
                      onClick={() => openCourseInPlayer(c.courseId)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-xs transition",
                        playingThis
                          ? isDark
                            ? "bg-slate-800 font-semibold text-white"
                            : "bg-slate-100 font-semibold text-slate-900"
                          : isDark
                            ? "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Play
                          className="h-3 w-3 shrink-0"
                          style={playingThis ? { color: accent } : undefined}
                        />
                        <span className="truncate">{c.courseTitle}</span>
                      </span>
                      <span className="shrink-0 text-[10px] text-emerald-500">
                        {c.percentComplete}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        {/* Bottom Actions */}
        <div
          className={cn(
            "space-y-2 border-t pt-3",
            isDark ? "border-slate-800" : "border-slate-200/80"
          )}
        >
          <div className={cn("flex items-center", compact ? "flex-col gap-2" : "gap-2")}>
            {activeAcademy?.slug && (
              <Link
                href={`/site/${activeAcademy.slug}/courses`}
                title="Browse Academy Courses"
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition",
                  isDark
                    ? "border-slate-700 text-slate-200 hover:bg-slate-800"
                    : "border-slate-200 text-slate-700 hover:bg-slate-100",
                  compact ? "h-9 w-9" : "flex-1 px-2.5 py-2"
                )}
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                {!compact && <span>Browse Courses</span>}
              </Link>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleSignOut}
              title="Sign Out"
              aria-label="Sign Out"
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
    <div
      className={cn(
        "flex h-dvh overflow-hidden transition-colors",
        isDark ? "dark bg-slate-950 text-slate-50" : "bg-slate-50 text-slate-900"
      )}
      style={
        !isDark
          ? ({
              "--background": "#f8fafc",
              "--foreground": "#0f172a",
              "--card": "#ffffff",
              "--card-foreground": "#0f172a",
              "--muted": "#f1f5f9",
              "--muted-foreground": "#64748b",
              "--border": "#e2e8f0",
              colorScheme: "light",
            } as React.CSSProperties)
          : undefined
      }
    >
      {/* Desktop Collapsible Sidebar (fixed to viewport; main column scrolls independently) */}
      <aside
        className={cn(
          "hidden h-full shrink-0 border-r transition-all duration-200 lg:block print:hidden",
          isDark ? "border-slate-800 bg-slate-950" : "border-slate-200/80 bg-white",
          sidebarCollapsed ? "w-[74px]" : "w-64"
        )}
      >
        <div className="h-full overflow-hidden">{renderSidebarInner(sidebarCollapsed)}</div>
      </aside>

      {/* Mobile Drawer Sheet */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className={cn("w-72 p-0", isDark ? "dark border-slate-800 bg-slate-950 text-slate-50" : "bg-white")}
        >
          {renderSidebarInner(false)}
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Fixed Non-Shrinking Top Header */}
        <header
          className={cn(
            "z-30 flex h-16 min-h-16 shrink-0 items-center justify-between gap-3 border-b px-4 backdrop-blur-xl sm:px-6 print:hidden",
            isDark ? "border-slate-800 bg-slate-950/90" : "border-slate-200/80 bg-white/95"
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className={cn(
                "shrink-0 cursor-pointer lg:hidden",
                isDark && "border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
              )}
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="hidden shrink-0 cursor-pointer lg:inline-flex"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </Button>

            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-bold tracking-tight sm:text-base">{activePageTitle}</span>
              {activeAcademy && (
                <>
                  <span className="hidden text-xs opacity-40 sm:inline">·</span>
                  <span
                    className={cn(
                      "hidden text-xs font-medium sm:inline",
                      isDark ? "text-slate-400" : "text-slate-500"
                    )}
                  >
                    {activeAcademy.name}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setThemeOverride(isDark ? "light" : "dark")}
              title={`Switch to ${isDark ? "light" : "dark"} mode`}
              aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
              className={cn(
                "inline-flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-full border transition",
                isDark
                  ? "border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              )}
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            {activeSection !== "player" && continueLearning && (
              <Button
                type="button"
                size="sm"
                onClick={() => openCourseInPlayer(continueLearning.courseId)}
                className="hidden rounded-xl text-white sm:inline-flex"
                style={{ backgroundColor: accent }}
              >
                <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
                Resume Learning
              </Button>
            )}

            <button
              type="button"
              onClick={() => navigateToSection("profile")}
              className={cn(
                "flex shrink-0 cursor-pointer items-center gap-2 rounded-full border p-1 transition sm:pr-3",
                isDark
                  ? "border-slate-800 bg-slate-900 hover:bg-slate-800"
                  : "border-slate-200 bg-slate-50 hover:bg-slate-100"
              )}
            >
              <div
                className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white"
                style={{ backgroundColor: accent }}
              >
                {initials}
              </div>
              <div className="hidden text-left leading-tight sm:block">
                <p className="text-xs font-semibold">{data?.user.name}</p>
                <p className={cn("text-[10px]", isDark ? "text-slate-400" : "text-slate-500")}>
                  {data?.user.email}
                </p>
              </div>
            </button>
          </div>
        </header>

        {/* Main Content Area (Independent Flex-Column Scroll Container So Footer Stays At Bottom) */}
        <div className="invisible-scroll flex min-h-0 flex-1 flex-col overflow-y-auto">
          <main
            className={cn(
              "mx-auto w-full flex-1 space-y-5 p-3 pb-6 sm:p-6",
              activeSection === "player" ? "max-w-[1600px]" : "max-w-[1440px]"
            )}
          >
          {activeSection === "player" ? (
            activeCourseId ? (
              <EmbeddedCoursePlayer
                courseId={activeCourseId}
                accent={accent}
                isDark={isDark}
                onBackToCourses={() => navigateToSection("courses")}
                onOpenCompiler={() => navigateToSection("compiler")}
                onProgressUpdated={handlePlayerProgressUpdate}
              />
            ) : (
              <Card
                className={cn(
                  "flex min-h-[300px] flex-col items-center justify-center rounded-3xl border-dashed p-10 text-center",
                  isDark && "border-slate-800 bg-slate-900 text-slate-100"
                )}
              >
                <PlayCircle className="mb-3 h-10 w-10 text-slate-400" />
                <h3 className="text-base font-semibold">No course selected</h3>
                <p className={cn("mt-1 max-w-md text-sm", isDark ? "text-slate-400" : "text-slate-500")}>
                  Enroll in a course or select one from My Courses to watch lessons right here.
                </p>
                <Button
                  type="button"
                  onClick={() => navigateToSection("courses")}
                  className="mt-4 rounded-xl text-white"
                  style={{ backgroundColor: accent }}
                >
                  View My Courses
                </Button>
              </Card>
            )
          ) : null}

          {activeSection === "courses" && (
            <div className="space-y-6">
              {continueLearning && (
                <Card
                  className="relative overflow-hidden rounded-3xl border-0 text-white shadow-xl print:hidden"
                  style={{
                    background: `linear-gradient(125deg, ${bannerDeep} 0%, ${bannerMid} 58%, ${bannerBright} 100%)`,
                    boxShadow: `0 20px 45px -18px ${accent}70`,
                  }}
                >
                  {/* Decorative ambient theme glows */}
                  <div
                    className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full blur-3xl"
                    style={{ backgroundColor: "rgba(255,255,255,0.22)" }}
                  />
                  <div
                    className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full blur-3xl"
                    style={{ backgroundColor: `${bannerBright}45` }}
                  />
                  <CardContent className="relative z-10 flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="border border-white/25 bg-white/15 text-white backdrop-blur-sm hover:bg-white/20">
                          Continue Learning
                        </Badge>
                        <span className="text-xs font-medium text-white/85">
                          {continueLearning.businessName}
                        </span>
                      </div>
                      <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                        {continueLearning.courseTitle}
                      </h2>
                      <p className="text-xs text-white/80 sm:text-sm">
                        Instructor: {continueLearning.instructorName} · {continueLearning.totalLessons}{" "}
                        {continueLearning.totalLessons === 1 ? "lesson" : "lessons"}
                      </p>
                      <div className="flex items-center gap-3 pt-1">
                        <div className="h-2.5 w-44 overflow-hidden rounded-full bg-black/25 ring-1 ring-white/15 sm:w-56">
                          <div
                            className="h-full rounded-full bg-white transition-all"
                            style={{ width: `${continueLearning.percentComplete}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-white">
                          {continueLearning.percentComplete}% complete
                        </span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="lg"
                      onClick={() => openCourseInPlayer(continueLearning.courseId)}
                      className="w-full cursor-pointer rounded-xl bg-white font-bold shadow-md transition hover:scale-[1.02] hover:bg-white/95 sm:w-auto"
                      style={{ color: bannerDeep }}
                    >
                      <Play className="mr-2 h-4 w-4 fill-current" />
                      Watch Here Now
                    </Button>
                  </CardContent>
                </Card>
              )}

              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 print:hidden">
                <Card
                  className={cn(
                    "rounded-2xl",
                    isDark && "border-slate-800 bg-slate-900 text-slate-100"
                  )}
                >
                  <CardHeader className="pb-2">
                    <CardDescription className="flex items-center gap-1.5 text-xs">
                      <BookOpen className="h-3.5 w-3.5" style={{ color: accent }} />
                      Enrolled Courses
                    </CardDescription>
                    <CardTitle className="text-2xl">{stats.total}</CardTitle>
                  </CardHeader>
                </Card>
                <Card
                  className={cn(
                    "rounded-2xl",
                    isDark && "border-slate-800 bg-slate-900 text-slate-100"
                  )}
                >
                  <CardHeader className="pb-2">
                    <CardDescription className="flex items-center gap-1.5 text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      Completed
                    </CardDescription>
                    <CardTitle className="text-2xl">{stats.completed}</CardTitle>
                  </CardHeader>
                </Card>
                <Card
                  className={cn(
                    "rounded-2xl",
                    isDark && "border-slate-800 bg-slate-900 text-slate-100"
                  )}
                >
                  <CardHeader className="pb-2">
                    <CardDescription className="flex items-center gap-1.5 text-xs">
                      <History className="h-3.5 w-3.5 text-indigo-400" />
                      Average Progress
                    </CardDescription>
                    <CardTitle className="text-2xl">{stats.avgProgress}%</CardTitle>
                  </CardHeader>
                </Card>
                <Card
                  className={cn(
                    "rounded-2xl",
                    isDark && "border-slate-800 bg-slate-900 text-slate-100"
                  )}
                >
                  <CardHeader className="pb-2">
                    <CardDescription className="flex items-center gap-1.5 text-xs">
                      <Award className="h-3.5 w-3.5 text-amber-500" />
                      Certificates
                    </CardDescription>
                    <CardTitle className="text-2xl">{stats.certificates}</CardTitle>
                  </CardHeader>
                </Card>
              </div>

              {filteredEnrollments.length === 0 ? (
                <Card
                  className={cn(
                    "flex min-h-[260px] flex-col items-center justify-center rounded-3xl border-dashed p-8 text-center",
                    isDark && "border-slate-800 bg-slate-900 text-slate-100"
                  )}
                >
                  <GraduationCap className="mb-3 h-10 w-10 text-slate-400" />
                  <h3 className="text-base font-semibold">No enrolled courses yet</h3>
                  <p
                    className={cn(
                      "mt-1 max-w-md text-sm",
                      isDark ? "text-slate-400" : "text-slate-500"
                    )}
                  >
                    Visit any Startify-powered academy website and click Enroll Now to start
                    learning.
                  </p>
                </Card>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredEnrollments.map((item) => {
                    const cardAccent = item.primaryColor || accent;
                    return (
                      <Card
                        key={item.enrollmentId}
                        className={cn(
                          "group flex flex-col gap-0 overflow-hidden rounded-3xl p-0 transition hover:-translate-y-0.5 hover:shadow-lg",
                          isDark
                            ? "border-slate-800 bg-slate-900 text-slate-100"
                            : "border-slate-200/90 bg-white"
                        )}
                      >
                        <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                          {item.courseThumbnail ? (
                            <Image
                              src={item.courseThumbnail}
                              alt={item.courseTitle}
                              fill
                              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 400px"
                              className="object-cover transition duration-300 group-hover:scale-105"
                              unoptimized
                            />
                          ) : (
                            <div
                              className="flex h-full items-center justify-center"
                              style={{ backgroundColor: `${cardAccent}18`, color: cardAccent }}
                            >
                              <BookOpen className="h-10 w-10" />
                            </div>
                          )}
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20" />
                          <Badge className="absolute left-3 top-3 flex items-center gap-1.5 border-0 bg-slate-950/85 text-white backdrop-blur-sm">
                            {item.businessLogoUrl ? (
                              <Image
                                src={item.businessLogoUrl}
                                alt={item.businessName}
                                width={14}
                                height={14}
                                className="h-3.5 w-3.5 rounded-full object-cover"
                                unoptimized
                              />
                            ) : null}
                            {item.businessName}
                          </Badge>
                          {item.percentComplete === 100 && (
                            <Badge className="absolute right-3 top-3 border-0 bg-emerald-500 text-white">
                              Completed
                            </Badge>
                          )}
                        </div>
                        <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
                          <div className="space-y-2">
                            <h3 className="line-clamp-2 text-base font-bold leading-snug">
                              {item.courseTitle}
                            </h3>
                            <p
                              className={cn(
                                "text-xs",
                                isDark ? "text-slate-400" : "text-slate-500"
                              )}
                            >
                              Instructor: {item.instructorName} · {item.totalLessons} lessons
                            </p>
                            <div className="space-y-1 pt-1">
                              <div className="flex justify-between text-xs font-medium">
                                <span>Progress</span>
                                <span>{item.percentComplete}%</span>
                              </div>
                              <div
                                className={cn(
                                  "h-1.5 overflow-hidden rounded-full",
                                  isDark ? "bg-slate-800" : "bg-slate-100"
                                )}
                              >
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${item.percentComplete}%`,
                                    backgroundColor: cardAccent,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => openCourseInPlayer(item.courseId)}
                              className="flex-1 cursor-pointer rounded-xl text-white hover:opacity-90"
                              style={{ backgroundColor: cardAccent }}
                            >
                              <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
                              {item.percentComplete > 0 ? "Continue Watching" : "Start Course"}
                            </Button>
                            {item.businessSlug && (
                              <Link
                                href={`/site/${item.businessSlug}`}
                                title="Open Academy Website"
                                className={cn(
                                  buttonVariants({ variant: "outline", size: "sm" }),
                                  "rounded-xl",
                                  isDark && "border-slate-700 bg-slate-800 text-slate-100"
                                )}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Link>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeSection === "compiler" && hasTechnologyCourse && (
            <StudentCodeCompiler accent={accent} isDark={isDark} />
          )}

          {activeSection === "certificates" && (
            <div className="space-y-4">
              {filteredEnrollments.filter((e) => e.certificateCode).length === 0 ? (
                <Card
                  className={cn(
                    "flex min-h-[260px] flex-col items-center justify-center rounded-3xl border-dashed p-10 text-center",
                    isDark && "border-slate-800 bg-slate-900 text-slate-100"
                  )}
                >
                  <Award className="mb-3 h-10 w-10 text-slate-400" />
                  <h3 className="text-base font-semibold">
                    Complete a course to earn a certificate
                  </h3>
                  <p
                    className={cn(
                      "mt-1 max-w-md text-sm",
                      isDark ? "text-slate-400" : "text-slate-500"
                    )}
                  >
                    Once you reach 100% completion in any course, your downloadable academy
                    certificate appears here.
                  </p>
                </Card>
              ) : (
                <div className="grid gap-6 lg:grid-cols-2">
                  {filteredEnrollments
                    .filter((e) => e.certificateCode)
                    .map((e) => (
                      <CourseCertificateCard
                        key={e.enrollmentId}
                        studentName={data?.user.name || "Student"}
                        courseTitle={e.courseTitle}
                        instructorName={e.instructorName}
                        businessName={e.businessName}
                        businessLogoUrl={e.businessLogoUrl}
                        primaryColor={e.primaryColor || accent}
                        certificateCode={e.certificateCode!}
                        issuedAt={e.certificateIssuedAt}
                        dark={isDark}
                      />
                    ))}
                </div>
              )}
            </div>
          )}

          {activeSection === "purchases" && (
            <Card
              className={cn(
                "rounded-2xl",
                isDark && "border-slate-800 bg-slate-900 text-slate-100"
              )}
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Receipt className="h-4 w-4" style={{ color: accent }} />
                  Invoices &amp; Purchase History
                </CardTitle>
                <CardDescription>
                  View, preview, print, and download PDF invoices for all paid course enrollments.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data && data.purchases.length === 0 ? (
                  <p
                    className={cn(
                      "py-8 text-center text-sm",
                      isDark ? "text-slate-400" : "text-slate-500"
                    )}
                  >
                    No transactions or invoices yet.
                  </p>
                ) : (
                  <div
                    className={cn(
                      "divide-y",
                      isDark ? "divide-slate-800" : "divide-slate-100"
                    )}
                  >
                    {data?.purchases.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{p.courseTitle}</span>
                            {p.invoice && (
                              <Badge variant="outline" className="font-mono text-[11px]">
                                {p.invoice.invoiceNumber}
                              </Badge>
                            )}
                          </div>
                          <div
                            className={cn(
                              "text-xs",
                              isDark ? "text-slate-400" : "text-slate-500"
                            )}
                          >
                            {p.businessName} · {new Date(p.createdAt).toLocaleDateString()} ·{" "}
                            {p.method}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold">
                            {p.amountMinor === 0
                              ? "Free"
                              : formatMoney(p.amountMinor, p.currency)}
                          </span>
                          <Badge variant={p.status === "PAID" ? "default" : "secondary"}>
                            {p.status}
                          </Badge>
                          {p.invoice && (
                            <>
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() => void openInvoicePreview(p)}
                                className={cn(
                                  "h-7 cursor-pointer rounded-lg px-2.5 text-xs",
                                  isDark && "border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                                )}
                              >
                                <FileText className="mr-1 h-3.5 w-3.5" />
                                View Invoice
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() =>
                                  void downloadInvoicePdf(p.invoice!, {
                                    primaryColor: p.primaryColor || accent,
                                    businessLogoUrl: p.businessLogoUrl,
                                  })
                                }
                                className={cn(
                                  "h-7 cursor-pointer rounded-lg px-2.5 text-xs",
                                  isDark && "border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                                )}
                              >
                                <Download className="mr-1 h-3.5 w-3.5" />
                                PDF
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeSection === "profile" && (
            <Card
              className={cn(
                "max-w-xl rounded-2xl",
                isDark && "border-slate-800 bg-slate-900 text-slate-100"
              )}
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserIcon className="h-4 w-4" style={{ color: accent }} />
                  Learner Profile Settings
                </CardTitle>
                <CardDescription>
                  Keep your student identity updated across all courses
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-name">Full Name</Label>
                    <Input
                      id="prof-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className={isDark ? "border-slate-700 bg-slate-950" : undefined}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-headline">Headline / Goal</Label>
                    <Input
                      id="prof-headline"
                      placeholder="Full Stack Developer Aspirant"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      className={isDark ? "border-slate-700 bg-slate-950" : undefined}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-phone">Phone Number</Label>
                    <Input
                      id="prof-phone"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={isDark ? "border-slate-700 bg-slate-950" : undefined}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-bio">Bio</Label>
                    <Textarea
                      id="prof-bio"
                      rows={3}
                      placeholder="Tell instructors what you are learning..."
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className={isDark ? "border-slate-700 bg-slate-950" : undefined}
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-xl text-white hover:opacity-90"
                    style={{ backgroundColor: accent }}
                  >
                    {savingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <Settings className="mr-1.5 h-4 w-4" />
                    Save Profile
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </main>

        <footer
          className={cn(
            "mt-auto shrink-0 border-t px-4 py-5 text-xs print:hidden",
            isDark
              ? "border-slate-800 bg-slate-950 text-slate-400"
              : "border-slate-200 bg-white text-slate-500"
          )}
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 sm:px-4">
            <span>
              {activeAcademy
                ? `© ${new Date().getFullYear()} ${activeAcademy.name}. Student Learning Portal.`
                : "Startify Unified Student Dashboard"}
            </span>
            <Link href="/" className="inline-flex items-center gap-1.5 font-medium hover:underline">
              <span>Powered by Startify</span>
              <Image src="/logo.png" alt="Startify" width={16} height={16} className="rounded" />
            </Link>
          </div>
        </footer>
        </div>
      </div>

      {/* Student Portal Branded Invoice PDF Modal */}
      <Dialog
        open={Boolean(previewPurchase?.invoice)}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewPurchase(null);
            setPdfBlobUrl(null);
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-h-[94vh] overflow-hidden border-border/80 bg-muted/40 p-0 sm:max-w-4xl"
        >
          {previewPurchase?.invoice && (
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-background/95 px-5 py-3 backdrop-blur">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold">
                    {previewPurchase.invoice.invoiceNumber}.pdf
                  </span>
                  <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    {previewPurchase.invoice.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      void downloadInvoicePdf(previewPurchase.invoice!, {
                        primaryColor: previewPurchase.primaryColor || accent,
                        businessLogoUrl: previewPurchase.businessLogoUrl,
                      })
                    }
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Download PDF
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (pdfBlobUrl) {
                        window.open(pdfBlobUrl, "_blank", "noopener,noreferrer");
                      } else {
                        window.print();
                      }
                    }}
                  >
                    <Printer className="mr-1.5 h-3.5 w-3.5" /> Print
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => {
                      setPreviewPurchase(null);
                      setPdfBlobUrl(null);
                    }}
                    aria-label="Close invoice preview"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="h-[78vh] w-full bg-slate-900 p-3 sm:p-4">
                {pdfGenerating || !pdfBlobUrl ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-300">
                    <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
                    <span className="text-xs">Rendering client-side PDF invoice...</span>
                  </div>
                ) : (
                  <iframe
                    title={`Invoice ${previewPurchase.invoice.invoiceNumber} PDF`}
                    src={pdfBlobUrl}
                    className="h-full w-full rounded-xl border border-slate-700 bg-white shadow-2xl"
                  />
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function LearnerDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" />
          Loading Student Portal...
        </div>
      }
    >
      <LearnerDashboardContent />
    </Suspense>
  );
}
