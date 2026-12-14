"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  History,
  Loader2,
  LogOut,
  Play,
  Receipt,
  Settings,
  User as UserIcon,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
import { CourseCertificateCard } from "@/components/learn/course-certificate-card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface LearnerEnrollmentItem {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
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

interface LearnerPurchaseItem {
  id: string;
  courseTitle: string;
  businessName: string;
  amountMinor: number;
  currency: string;
  method: string;
  status: string;
  createdAt: string;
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
  enrollments: LearnerEnrollmentItem[];
  purchases: LearnerPurchaseItem[];
}

export default function LearnerDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [selectedBusinessSlug, setSelectedBusinessSlug] = useState<string>("ALL");

  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");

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
  const isDark = activeAcademy?.themeMode === "dark";

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" />
        Loading Student Portal...
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex min-h-screen flex-col transition-colors",
        isDark ? "bg-slate-950 text-slate-50" : "bg-slate-50/70 text-slate-900"
      )}
      style={{
        backgroundImage: `radial-gradient(circle at top right, ${accent}14, transparent 48%)`,
      }}
    >
      <header
        className={cn(
          "sticky top-0 z-30 border-b backdrop-blur print:hidden",
          isDark ? "border-slate-800 bg-slate-950/90" : "border-slate-200 bg-white/95"
        )}
      >
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {activeAcademy?.logoUrl ? (
              <Image
                src={activeAcademy.logoUrl}
                alt={activeAcademy.name}
                width={38}
                height={38}
                className="h-9.5 w-9.5 shrink-0 rounded-xl object-cover ring-1 ring-black/10"
                unoptimized
              />
            ) : (
              <div
                className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                style={{ backgroundColor: accent }}
              >
                {activeAcademy ? (
                  <span className="text-sm font-black">
                    {activeAcademy.name.slice(0, 1).toUpperCase()}
                  </span>
                ) : (
                  <GraduationCap className="h-5 w-5" />
                )}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 font-bold">
                <span className="truncate">
                  {activeAcademy ? activeAcademy.name : "Startify Learn"}
                </span>
                <Badge
                  className="text-[10px]"
                  style={{ backgroundColor: `${accent}1f`, color: accent }}
                >
                  Student Portal
                </Badge>
              </div>
              <p className={cn("truncate text-xs", isDark ? "text-slate-400" : "text-slate-500")}>
                {activeAcademy?.tagline || "Unified learning across all Startify-powered academies"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {activeAcademy?.slug && (
              <Link
                href={`/site/${activeAcademy.slug}/courses`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "hidden rounded-xl sm:inline-flex",
                  isDark && "border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
                )}
              >
                Browse Courses
              </Link>
            )}
            <div className="hidden text-right md:block">
              <div className="text-sm font-semibold">{data?.user.name}</div>
              <div className={cn("text-xs", isDark ? "text-slate-400" : "text-slate-500")}>
                {data?.user.email}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              className={cn(
                "rounded-xl",
                isDark && "border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
              )}
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {academies.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <span className={cn("text-xs font-semibold", isDark ? "text-slate-400" : "text-slate-500")}>
              Filter Academy:
            </span>
            <Button
              type="button"
              size="sm"
              variant={selectedBusinessSlug === "ALL" ? "default" : "outline"}
              onClick={() => setSelectedBusinessSlug("ALL")}
              className="h-7 rounded-full px-3 text-xs"
              style={selectedBusinessSlug === "ALL" ? { backgroundColor: accent, color: "#fff" } : undefined}
            >
              All Academies ({data?.enrollments.length ?? 0})
            </Button>
            {academies.map((a) => (
              <Button
                key={a.slug || a.name}
                type="button"
                size="sm"
                variant={selectedBusinessSlug === a.slug ? "default" : "outline"}
                onClick={() => setSelectedBusinessSlug(a.slug)}
                className="h-7 rounded-full px-3 text-xs"
                style={
                  selectedBusinessSlug === a.slug
                    ? { backgroundColor: a.primaryColor, color: "#fff" }
                    : undefined
                }
              >
                {a.name}
              </Button>
            ))}
          </div>
        )}

        {continueLearning && (
          <Card
            className="overflow-hidden rounded-3xl border-0 text-white shadow-lg print:hidden"
            style={{
              background: `linear-gradient(135deg, #0f172a 0%, ${accent} 140%)`,
            }}
          >
            <CardContent className="flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
              <div className="space-y-2">
                <Badge className="bg-white/15 text-white hover:bg-white/20">Continue Learning</Badge>
                <h2 className="text-xl font-bold sm:text-2xl">{continueLearning.courseTitle}</h2>
                <p className="text-sm text-white/80">
                  {continueLearning.businessName} · Instructor: {continueLearning.instructorName}
                </p>
                <div className="flex items-center gap-3 pt-1">
                  <div className="h-2 w-40 overflow-hidden rounded-full bg-white/20 sm:w-52">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all"
                      style={{ width: `${continueLearning.percentComplete}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-emerald-300">
                    {continueLearning.percentComplete}% complete
                  </span>
                </div>
              </div>
              <Link
                href={`/learn/courses/${continueLearning.courseId}`}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "w-full rounded-xl bg-white text-slate-900 hover:bg-slate-100 sm:w-auto"
                )}
              >
                <Play className="mr-2 h-4 w-4 fill-current" />
                Resume Course
              </Link>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 print:hidden">
          <Card className={cn("rounded-2xl", isDark && "border-slate-800 bg-slate-900 text-slate-100")}>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5 text-xs">
                <BookOpen className="h-3.5 w-3.5" style={{ color: accent }} />
                Enrolled Courses
              </CardDescription>
              <CardTitle className="text-2xl">{stats.total}</CardTitle>
            </CardHeader>
          </Card>
          <Card className={cn("rounded-2xl", isDark && "border-slate-800 bg-slate-900 text-slate-100")}>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5 text-xs">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                Completed
              </CardDescription>
              <CardTitle className="text-2xl">{stats.completed}</CardTitle>
            </CardHeader>
          </Card>
          <Card className={cn("rounded-2xl", isDark && "border-slate-800 bg-slate-900 text-slate-100")}>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5 text-xs">
                <History className="h-3.5 w-3.5 text-indigo-400" />
                Average Progress
              </CardDescription>
              <CardTitle className="text-2xl">{stats.avgProgress}%</CardTitle>
            </CardHeader>
          </Card>
          <Card className={cn("rounded-2xl", isDark && "border-slate-800 bg-slate-900 text-slate-100")}>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5 text-xs">
                <Award className="h-3.5 w-3.5 text-amber-500" />
                Certificates
              </CardDescription>
              <CardTitle className="text-2xl">{stats.certificates}</CardTitle>
            </CardHeader>
          </Card>
        </div>

        <Tabs defaultValue="courses" className="flex flex-1 flex-col space-y-4">
          <TabsList
            className={cn(
              "grid w-full grid-cols-2 gap-1 rounded-xl sm:inline-grid sm:w-auto sm:grid-cols-4 print:hidden",
              isDark && "bg-slate-900 text-slate-300"
            )}
          >
            <TabsTrigger value="courses">My Courses</TabsTrigger>
            <TabsTrigger value="certificates">Certificates ({stats.certificates})</TabsTrigger>
            <TabsTrigger value="purchases">Purchases</TabsTrigger>
            <TabsTrigger value="profile">Profile</TabsTrigger>
          </TabsList>

          <TabsContent value="courses" className="flex-1 space-y-4">
            {filteredEnrollments.length === 0 ? (
              <Card
                className={cn(
                  "flex min-h-[260px] flex-col items-center justify-center rounded-3xl border-dashed p-8 text-center",
                  isDark && "border-slate-800 bg-slate-900 text-slate-100"
                )}
              >
                <GraduationCap className="mb-3 h-10 w-10 text-slate-400" />
                <h3 className="text-base font-semibold">No enrolled courses yet</h3>
                <p className={cn("mt-1 max-w-md text-sm", isDark ? "text-slate-400" : "text-slate-500")}>
                  Visit any Startify-powered academy website and click Enroll Now to start learning.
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
                        "flex flex-col overflow-hidden rounded-2xl transition hover:-translate-y-0.5 hover:shadow-lg",
                        isDark && "border-slate-800 bg-slate-900 text-slate-100"
                      )}
                    >
                      <div className="relative h-44 w-full bg-slate-100">
                        {item.courseThumbnail ? (
                          <Image
                            src={item.courseThumbnail}
                            alt={item.courseTitle}
                            fill
                            className="object-cover"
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
                        <Badge className="absolute left-3 top-3 flex items-center gap-1.5 bg-slate-950/85 text-white">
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
                      </div>
                      <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
                        <div className="space-y-2">
                          <h3 className="line-clamp-2 font-bold">{item.courseTitle}</h3>
                          <p className={cn("text-xs", isDark ? "text-slate-400" : "text-slate-500")}>
                            Instructor: {item.instructorName} · {item.totalLessons} lessons
                          </p>
                          <div className="space-y-1 pt-1">
                            <div className="flex justify-between text-xs font-medium">
                              <span>Progress</span>
                              <span>{item.percentComplete}%</span>
                            </div>
                            <div className={cn("h-1.5 overflow-hidden rounded-full", isDark ? "bg-slate-800" : "bg-slate-100")}>
                              <div
                                className="h-full rounded-full transition-all"
                                style={{ width: `${item.percentComplete}%`, backgroundColor: cardAccent }}
                              />
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/learn/courses/${item.courseId}`}
                            className={cn(
                              buttonVariants({ size: "sm" }),
                              "flex-1 rounded-xl text-white hover:opacity-90"
                            )}
                            style={{ backgroundColor: cardAccent }}
                          >
                            {item.percentComplete > 0 ? "Continue" : "Start Course"}
                          </Link>
                          {item.businessSlug && (
                            <Link
                              href={`/site/${item.businessSlug}`}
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
          </TabsContent>

          <TabsContent value="certificates" className="flex-1 space-y-4">
            {filteredEnrollments.filter((e) => e.certificateCode).length === 0 ? (
              <Card
                className={cn(
                  "flex min-h-[260px] flex-col items-center justify-center rounded-3xl border-dashed p-10 text-center",
                  isDark && "border-slate-800 bg-slate-900 text-slate-100"
                )}
              >
                <Award className="mb-3 h-10 w-10 text-slate-400" />
                <h3 className="text-base font-semibold">Complete a course to earn a certificate</h3>
                <p className={cn("mt-1 max-w-md text-sm", isDark ? "text-slate-400" : "text-slate-500")}>
                  Once you reach 100% completion in any course, your downloadable academy certificate appears here.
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
          </TabsContent>

          <TabsContent value="purchases" className="flex-1">
            <Card className={cn("rounded-2xl", isDark && "border-slate-800 bg-slate-900 text-slate-100")}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Receipt className="h-4 w-4" style={{ color: accent }} />
                  Purchase History
                </CardTitle>
                <CardDescription>All free and paid course enrollments across academies</CardDescription>
              </CardHeader>
              <CardContent>
                {data && data.purchases.length === 0 ? (
                  <p className={cn("py-8 text-center text-sm", isDark ? "text-slate-400" : "text-slate-500")}>
                    No transactions yet.
                  </p>
                ) : (
                  <div className={cn("divide-y", isDark ? "divide-slate-800" : "divide-slate-100")}>
                    {data?.purchases.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                        <div>
                          <div className="font-semibold">{p.courseTitle}</div>
                          <div className={cn("text-xs", isDark ? "text-slate-400" : "text-slate-500")}>
                            {p.businessName} · {new Date(p.createdAt).toLocaleDateString()} · {p.method}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">
                            {p.amountMinor === 0 ? "Free" : formatMoney(p.amountMinor, p.currency)}
                          </span>
                          <Badge variant={p.status === "PAID" ? "default" : "secondary"}>{p.status}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="profile" className="flex-1">
            <Card className={cn("max-w-xl rounded-2xl", isDark && "border-slate-800 bg-slate-900 text-slate-100")}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserIcon className="h-4 w-4" style={{ color: accent }} />
                  Learner Profile Settings
                </CardTitle>
                <CardDescription>Keep your student identity updated across all courses</CardDescription>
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
          </TabsContent>
        </Tabs>
      </main>

      <footer
        className={cn(
          "mt-auto border-t px-4 py-5 text-xs print:hidden",
          isDark
            ? "border-slate-800 bg-slate-950 text-slate-400"
            : "border-slate-200 bg-white text-slate-500"
        )}
      >
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 sm:px-6 lg:px-8">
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
  );
}
