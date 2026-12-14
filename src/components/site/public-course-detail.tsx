"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  GraduationCap,
  Loader2,
  Lock,
  Moon,
  Play,
  ShieldCheck,
  Sun,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
import { UnifiedVideoPlayer, type EmbedConfigPayload } from "@/components/lms/unified-video-player";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { VideoProvider } from "@/server/models/lms.model";

interface PublicLesson {
  id: string;
  title: string;
  durationMinutes: number;
  isFreePreview: boolean;
  videoUrl?: string;
  videoProvider: VideoProvider;
  embedConfig?: EmbedConfigPayload;
  description?: string;
}

interface PublicSection {
  id: string;
  title: string;
  lessons: PublicLesson[];
}

interface PublicCourseDetailProps {
  siteSlug: string;
  businessName: string;
  businessLogoUrl?: string;
  businessTagline?: string;
  primaryColor: string;
  themeMode: "light" | "dark";
  isAuthenticated: boolean;
  isEnrolled: boolean;
  course: {
    id: string;
    slug: string;
    title: string;
    subtitle?: string;
    description: string;
    thumbnailUrl?: string;
    previewVideoUrl?: string;
    previewVideoProvider?: VideoProvider;
    previewEmbedConfig?: EmbedConfigPayload;
    instructorName: string;
    instructorBio?: string;
    priceMinor: number;
    discountedPriceMinor?: number;
    currency: string;
    durationText?: string;
    level: string;
    category?: string;
    totalLessons: number;
  };
  sections: PublicSection[];
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function PublicCourseDetailClient({
  siteSlug,
  businessName,
  businessLogoUrl,
  businessTagline,
  primaryColor,
  themeMode,
  isAuthenticated,
  isEnrolled,
  course,
  sections,
}: PublicCourseDetailProps) {
  const router = useRouter();
  const [enrolling, setEnrolling] = useState(false);
  const [previewLesson, setPreviewLesson] = useState<PublicLesson | null>(null);
  const [playingHeaderPreview, setPlayingHeaderPreview] = useState(false);
  const [modeOverride, setModeOverride] = useState<"light" | "dark" | null>(null);
  const [aboutExpanded, setAboutExpanded] = useState(false);

  const isDark = (modeOverride ?? themeMode) === "dark";
  const effectiveMinor =
    typeof course.discountedPriceMinor === "number" ? course.discountedPriceMinor : course.priceMinor;
  const hasDiscount =
    typeof course.discountedPriceMinor === "number" && course.discountedPriceMinor < course.priceMinor;

  // Udemy-style upper preview video: use dedicated promo video or fall back to first free-preview lesson video
  const firstFreeVideoLesson = sections
    .flatMap((s) => s.lessons)
    .find((l) => l.isFreePreview && l.videoUrl && l.videoProvider !== "NONE");

  const cardPreviewProvider: VideoProvider =
    course.previewVideoUrl && course.previewVideoProvider && course.previewVideoProvider !== "NONE"
      ? course.previewVideoProvider
      : firstFreeVideoLesson?.videoProvider ?? "NONE";
  const cardPreviewRawUrl =
    course.previewVideoUrl || firstFreeVideoLesson?.videoUrl || undefined;
  const cardPreviewEmbedConfig =
    course.previewEmbedConfig ?? firstFreeVideoLesson?.embedConfig;
  const hasCardPreview = cardPreviewProvider !== "NONE" && Boolean(cardPreviewRawUrl);

  async function handleEnroll() {
    if (!isAuthenticated) {
      const nextUrl = `/site/${siteSlug}/courses/${course.slug || course.id}`;
      router.push(`/learn/sign-in?next=${encodeURIComponent(nextUrl)}`);
      return;
    }

    if (isEnrolled) {
      router.push(`/learn?courseId=${course.id}`);
      return;
    }

    setEnrolling(true);
    try {
      const res = await apiFetch<{
        enrollmentId?: string;
        alreadyEnrolled?: boolean;
        status?: string;
        orderId?: string;
        amountMinor?: number;
        currency?: string;
        keyId?: string;
      }>("/api/learn/enroll", {
        method: "POST",
        body: JSON.stringify({
          courseId: course.id,
          idempotencyKey: `enroll-${course.id}-${Date.now()}`,
        }),
      });

      if (res.alreadyEnrolled || res.status === "ACTIVE" || res.status === "COMPLETED") {
        toast.success("Enrolled! Opening course player...");
        router.push(`/learn?courseId=${course.id}`);
        return;
      }

      if (res.orderId && res.keyId) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          toast.error("Could not load Razorpay checkout.");
          return;
        }

        const rzp = new window.Razorpay({
          key: res.keyId,
          amount: res.amountMinor,
          currency: res.currency || "INR",
          name: businessName,
          description: course.title,
          image: businessLogoUrl?.startsWith("https://")
            ? businessLogoUrl
            : "https://startify.akashhalder.in/logo.png",
          order_id: res.orderId,
          theme: { color: primaryColor || "#2563EB" },
          handler: async (paymentRes: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await apiFetch("/api/learn/enroll", {
                method: "PATCH",
                body: JSON.stringify({
                  courseId: course.id,
                  razorpayOrderId: paymentRes.razorpay_order_id,
                  razorpayPaymentId: paymentRes.razorpay_payment_id,
                  razorpaySignature: paymentRes.razorpay_signature,
                }),
              });
              toast.success("Payment verified! Enrollment activated.");
              router.push(`/learn?courseId=${course.id}`);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Payment verification failed");
            }
          },
        });
        rzp.open();
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        const nextUrl = `/site/${siteSlug}/courses/${course.slug || course.id}`;
        router.push(`/learn/sign-in?next=${encodeURIComponent(nextUrl)}`);
        return;
      }
      toast.error(err instanceof Error ? err.message : "Unable to enroll");
    } finally {
      setEnrolling(false);
    }
  }

  const coursePath = `/site/${siteSlug}/courses/${course.slug || course.id}`;

  return (
    <div
      className={cn(
        "flex min-h-screen flex-col transition-colors",
        isDark ? "dark bg-slate-950 text-slate-50" : "bg-slate-50/70 text-slate-900"
      )}
    >
      <header
        className={cn(
          "sticky top-0 z-30 border-b backdrop-blur",
          isDark ? "border-slate-800 bg-slate-950/90" : "border-slate-200 bg-white/95"
        )}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href={`/site/${siteSlug}/courses`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium",
                isDark
                  ? "border-slate-700 text-slate-200 hover:bg-slate-800"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
              )}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Courses
            </Link>
            <Link href={`/site/${siteSlug}`} className="flex items-center gap-2.5">
              {businessLogoUrl ? (
                <Image
                  src={businessLogoUrl}
                  alt={businessName}
                  width={34}
                  height={34}
                  className="h-8.5 w-8.5 rounded-xl object-cover ring-1 ring-black/10"
                  unoptimized
                />
              ) : (
                <div
                  className="flex h-8.5 w-8.5 items-center justify-center rounded-xl text-xs font-black text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  {businessName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">{businessName}</div>
                {businessTagline && (
                  <p className={cn("hidden truncate text-[11px] sm:block", isDark ? "text-slate-400" : "text-slate-500")}>
                    {businessTagline}
                  </p>
                )}
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setModeOverride(isDark ? "light" : "dark")}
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
            {!isAuthenticated && (
              <Link
                href={`/learn/sign-up?next=${encodeURIComponent(coursePath)}`}
                className={cn(buttonVariants({ size: "sm" }), "rounded-xl text-white")}
                style={{ backgroundColor: primaryColor }}
              >
                <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                Student Sign Up
              </Link>
            )}
            <Link
              href={isAuthenticated ? "/learn" : `/learn/sign-in?next=${encodeURIComponent(coursePath)}`}
              className={cn(
                buttonVariants({ size: "sm", variant: "outline" }),
                "rounded-xl",
                isDark && "border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
              )}
            >
              <GraduationCap className="mr-1.5 h-4 w-4" style={{ color: primaryColor }} />
              {isAuthenticated ? "My Learning" : "Student Sign In"}
            </Link>
          </div>
        </div>
      </header>

      <section
        className="bg-slate-950 py-8 text-white sm:py-10"
        style={{
          backgroundImage: `radial-gradient(circle at top left, ${primaryColor}33, transparent 55%)`,
        }}
      >
        <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap gap-2">
              <Badge style={{ backgroundColor: `${primaryColor}33`, color: "#fff", borderColor: `${primaryColor}66` }}>
                {course.level}
              </Badge>
              {course.category && <Badge className="bg-white/15 text-white">{course.category}</Badge>}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">{course.title}</h1>
            <p className="line-clamp-2 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              {course.subtitle || course.description}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300 sm:gap-5">
              <span className="flex items-center gap-1.5">
                <UserCheck className="h-4 w-4" style={{ color: primaryColor }} />
                Instructor: <strong className="text-white">{course.instructorName}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-emerald-400" />
                {course.totalLessons} lessons
              </span>
              {course.durationText && (
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-amber-400" />
                  {course.durationText}
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card
              className={cn(
                "gap-0 overflow-hidden rounded-3xl p-0 shadow-2xl",
                isDark ? "border-slate-800 bg-slate-900 text-slate-100" : "border-slate-800 bg-white text-slate-900"
              )}
            >
              {playingHeaderPreview && hasCardPreview ? (
                <UnifiedVideoPlayer
                  title={`${course.title} preview`}
                  provider={cardPreviewProvider}
                  videoUrl={cardPreviewRawUrl}
                  embedConfig={cardPreviewEmbedConfig}
                  autoPlay
                />
              ) : (
                <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                  {course.thumbnailUrl ? (
                    <Image
                      src={course.thumbnailUrl}
                      alt={course.title}
                      fill
                      sizes="(max-width: 1024px) 100vw, 460px"
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <div
                      className="flex h-full items-center justify-center"
                      style={{ backgroundColor: `${primaryColor}22`, color: primaryColor }}
                    >
                      <GraduationCap className="h-12 w-12" />
                    </div>
                  )}
                  {hasCardPreview && (
                    <button
                      type="button"
                      onClick={() => setPlayingHeaderPreview(true)}
                      className="group absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/45 text-white transition hover:bg-slate-950/60"
                    >
                      <span
                        className="flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition group-hover:scale-110"
                        style={{ backgroundColor: primaryColor }}
                      >
                        <Play className="ml-0.5 h-6 w-6 fill-current text-white" />
                      </span>
                      <span className="rounded-full bg-black/70 px-3 py-1 text-xs font-semibold">
                        Preview this course
                      </span>
                    </button>
                  )}
                </div>
              )}

              <CardContent className="space-y-3.5 p-5">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-3xl font-black">
                    {effectiveMinor === 0 ? "Free" : formatMoney(effectiveMinor, course.currency)}
                  </span>
                  {hasDiscount && (
                    <span className="text-sm text-slate-400 line-through">
                      {formatMoney(course.priceMinor, course.currency)}
                    </span>
                  )}
                </div>

                <Button
                  onClick={handleEnroll}
                  disabled={enrolling}
                  size="lg"
                  className="w-full rounded-xl text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  {enrolling && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isEnrolled
                    ? "Go to Course Player"
                    : effectiveMinor === 0
                      ? "Enroll Free Now"
                      : "Enroll Now"}
                </Button>

                <div className={cn("space-y-2 border-t pt-3 text-xs", isDark ? "border-slate-800 text-slate-300" : "border-slate-100 text-slate-600")}>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-500" />
                    Hosted by {businessName} on Startify Learn
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" style={{ color: primaryColor }} />
                    Completion certificate included
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-start gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:gap-8">
        {/* Right Column on Desktop, First (Collapsed) on Mobile: About This Course */}
        <div className="order-1 lg:order-2 lg:col-span-5">
          <Card className={cn("rounded-3xl p-5 sm:p-6", isDark && "border-slate-800 bg-slate-900 text-slate-100")}>
            <h2 className="mb-3 text-lg font-bold">About This Course</h2>
            <p
              className={cn(
                "whitespace-pre-wrap text-sm leading-relaxed transition-all",
                !aboutExpanded && "line-clamp-3",
                isDark ? "text-slate-300" : "text-slate-600"
              )}
            >
              {course.description}
            </p>
            {(course.description.length > 160 || course.description.split("\n").length > 3) && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => setAboutExpanded((v) => !v)}
                className="mt-2 h-7 cursor-pointer px-2 text-xs font-semibold"
                style={{ color: primaryColor }}
              >
                {aboutExpanded ? (
                  <>
                    <ChevronUp className="mr-1 h-3.5 w-3.5" /> Show less
                  </>
                ) : (
                  <>
                    <ChevronDown className="mr-1 h-3.5 w-3.5" /> Read more
                  </>
                )}
              </Button>
            )}
            {course.instructorBio && aboutExpanded && (
              <div className={cn("mt-4 rounded-2xl p-4", isDark ? "bg-slate-800/70" : "bg-slate-50")}>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Instructor · {course.instructorName}
                </div>
                <p className={cn("mt-1 text-sm", isDark ? "text-slate-200" : "text-slate-700")}>
                  {course.instructorBio}
                </p>
              </div>
            )}
          </Card>
        </div>

        {/* Left Column on Desktop, Second on Mobile: Curriculum Only */}
        <div className="order-2 lg:order-1 lg:col-span-7">
          <Card className={cn("rounded-3xl p-5 sm:p-6", isDark && "border-slate-800 bg-slate-900 text-slate-100")}>
            <h2 className="mb-4 text-lg font-bold">Course Curriculum</h2>
            {sections.length === 0 ? (
              <p className="text-sm text-slate-400">Curriculum modules are being updated.</p>
            ) : (
              <div className="space-y-4">
                {sections.map((section, sIdx) => (
                  <div
                    key={section.id}
                    className={cn(
                      "overflow-hidden rounded-2xl border",
                      isDark ? "border-slate-800" : "border-slate-200"
                    )}
                  >
                    <div
                      className={cn(
                        "flex items-center justify-between px-4 py-3 text-sm font-bold",
                        isDark ? "bg-slate-800/70 text-slate-100" : "bg-slate-50 text-slate-900"
                      )}
                    >
                      <span>
                        Section {sIdx + 1}: {section.title}
                      </span>
                      <span className="text-xs font-normal text-slate-400">
                        {section.lessons.length} lessons
                      </span>
                    </div>
                    <div className={cn("divide-y", isDark ? "divide-slate-800" : "divide-slate-100")}>
                      {section.lessons.map((lesson) => (
                        <div
                          key={lesson.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                        >
                          <div className="flex items-center gap-2.5">
                            {lesson.isFreePreview ? (
                              <Play className="h-4 w-4 shrink-0" style={{ color: primaryColor }} />
                            ) : (
                              <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                            )}
                            <span className="font-medium">{lesson.title}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2.5">
                            {lesson.isFreePreview && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setPreviewLesson(lesson)}
                                className="h-7 rounded-lg text-xs"
                                style={{ color: primaryColor }}
                              >
                                Free Preview
                              </Button>
                            )}
                            <span className="text-xs text-slate-400">{lesson.durationMinutes} min</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </main>

      <footer
        className={cn(
          "border-t px-4 py-6 text-xs",
          isDark ? "border-slate-800 bg-slate-950 text-slate-400" : "border-slate-200 bg-white text-slate-500"
        )}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <span>© {new Date().getFullYear()} {businessName}. All rights reserved.</span>
          <Link href="/" className="inline-flex items-center gap-1.5 font-medium hover:underline">
            <span>Powered by Startify</span>
            <Image src="/logo.png" alt="Startify" width={16} height={16} className="rounded" />
          </Link>
        </div>
      </footer>

      {previewLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-3xl overflow-hidden rounded-3xl bg-slate-950 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: primaryColor }}>
                  Free Preview Lesson
                </span>
                <h3 className="text-sm font-bold">{previewLesson.title}</h3>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setPreviewLesson(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-4">
              {previewLesson.videoUrl ? (
                <div className="overflow-hidden rounded-xl">
                  <UnifiedVideoPlayer
                    title={previewLesson.title}
                    provider={previewLesson.videoProvider}
                    videoUrl={previewLesson.videoUrl}
                    embedConfig={previewLesson.embedConfig}
                  />
                </div>
              ) : (
                <p className="py-10 text-center text-sm text-slate-300">
                  {previewLesson.description || "Preview available after enrollment."}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
