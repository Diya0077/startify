import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Clock, GraduationCap, Sparkles, UserCheck, UserPlus } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { isDatabaseConfigured } from "@/server/db/mongoose";
import { getPublicCoursesBySiteSlug } from "@/server/services/lms.service";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PublicSiteCoursesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isDatabaseConfigured()) notFound();

  const data = await getPublicCoursesBySiteSlug(slug);
  if (!data) notFound();

  const primaryColor = data.website.theme?.primaryColor || "#2563EB";
  const isDark = data.website.theme?.mode === "dark";
  const { businessName, logoUrl, tagline } = data.website.branding;

  return (
    <div
      className={cn(
        "flex min-h-screen flex-col",
        isDark ? "bg-slate-950 text-slate-50" : "bg-slate-50/70 text-slate-900"
      )}
    >
      <header
        className={cn(
          "sticky top-0 z-30 border-b backdrop-blur",
          isDark ? "border-slate-800 bg-slate-950/90" : "border-slate-200 bg-white/95"
        )}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href={`/site/${slug}`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium",
                isDark
                  ? "border-slate-700 text-slate-200 hover:bg-slate-800"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
              )}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Website
            </Link>
            <div className="flex items-center gap-2.5">
              {logoUrl ? (
                <Image
                  src={logoUrl}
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
              <div>
                <h1 className="text-sm font-bold sm:text-base">{businessName}</h1>
                {tagline && (
                  <p className={cn("line-clamp-1 text-[11px]", isDark ? "text-slate-400" : "text-slate-500")}>
                    {tagline}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/learn/sign-up?next=${encodeURIComponent(`/site/${slug}/courses`)}`}
              className={cn(
                buttonVariants({ size: "sm" }),
                "rounded-xl text-white"
              )}
              style={{ backgroundColor: primaryColor }}
            >
              <UserPlus className="mr-1.5 h-3.5 w-3.5" />
              Student Sign Up
            </Link>
            <Link
              href="/learn"
              className={cn(
                buttonVariants({ size: "sm", variant: "outline" }),
                "rounded-xl",
                isDark && "border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
              )}
            >
              <GraduationCap className="mr-1.5 h-4 w-4" style={{ color: primaryColor }} />
              My Learning
            </Link>
          </div>
        </div>
      </header>

      <section
        className={cn("border-b py-12", isDark ? "border-slate-800 bg-slate-900/60" : "border-slate-200 bg-white")}
        style={{
          backgroundImage: `radial-gradient(circle at top right, ${primaryColor}20, transparent 55%)`,
        }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Badge className="mb-3 rounded-full" style={{ backgroundColor: `${primaryColor}22`, color: primaryColor }}>
            <Sparkles className="mr-1 h-3 w-3" />
            Online Learning Catalog
          </Badge>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Courses at {businessName}
          </h2>
          <p className={cn("mt-2 max-w-2xl text-base", isDark ? "text-slate-300" : "text-slate-600")}>
            Learn step-by-step with structured video lessons, downloadable resources, and lifetime access via your student account.
          </p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        {data.courses.length === 0 ? (
          <Card className={cn("rounded-3xl border-dashed p-12 text-center", isDark && "border-slate-800 bg-slate-900 text-slate-100")}>
            <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-400" />
            <h3 className="text-lg font-bold">No published courses yet</h3>
            <p className={cn("mt-1 text-sm", isDark ? "text-slate-400" : "text-slate-500")}>
              Check back soon for new batches and online programs.
            </p>
          </Card>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.courses.map((course) => {
              const effectiveMinor =
                typeof course.discountedPriceMinor === "number"
                  ? course.discountedPriceMinor
                  : course.priceMinor;
              const hasDiscount =
                typeof course.discountedPriceMinor === "number" &&
                course.discountedPriceMinor < course.priceMinor;

              return (
                <Card
                  key={course.id}
                  className={cn(
                    "group flex flex-col overflow-hidden rounded-3xl shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg",
                    isDark ? "border-slate-800 bg-slate-900 text-slate-100" : "border-slate-200/90 bg-white text-slate-900"
                  )}
                >
                  <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                    {course.thumbnailUrl ? (
                      <Image
                        src={course.thumbnailUrl}
                        alt={course.title}
                        fill
                        className="object-cover transition duration-300 group-hover:scale-105"
                        unoptimized
                      />
                    ) : (
                      <div
                        className="flex h-full items-center justify-center"
                        style={{ backgroundColor: `${primaryColor}16`, color: primaryColor }}
                      >
                        <GraduationCap className="h-12 w-12" />
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex gap-1.5">
                      <Badge className="bg-slate-900/85 text-white">{course.level}</Badge>
                      {course.category && (
                        <Badge variant="secondary" className="bg-white/90 text-slate-800">
                          {course.category}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <CardContent className="flex flex-1 flex-col justify-between gap-4 p-6">
                    <div className="space-y-2">
                      <h3 className="line-clamp-2 text-lg font-bold">{course.title}</h3>
                      {course.subtitle && (
                        <p className={cn("line-clamp-2 text-xs", isDark ? "text-slate-400" : "text-slate-600")}>
                          {course.subtitle}
                        </p>
                      )}
                      <div className={cn("flex flex-wrap items-center gap-3 pt-1 text-xs", isDark ? "text-slate-400" : "text-slate-500")}>
                        <span className="flex items-center gap-1">
                          <UserCheck className="h-3.5 w-3.5" />
                          {course.instructorName}
                        </span>
                        <span className="flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5" />
                          {course.totalLessons} lessons
                        </span>
                        {course.durationText && (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {course.durationText}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className={cn("flex items-center justify-between border-t pt-4", isDark ? "border-slate-800" : "border-slate-100")}>
                      <div>
                        <div className="text-lg font-extrabold">
                          {effectiveMinor === 0 ? "Free" : formatMoney(effectiveMinor, course.currency)}
                        </div>
                        {hasDiscount && (
                          <div className="text-xs text-slate-400 line-through">
                            {formatMoney(course.priceMinor, course.currency)}
                          </div>
                        )}
                      </div>

                      <Link
                        href={`/site/${slug}/courses/${course.slug || course.id}`}
                        className={cn(buttonVariants({ size: "sm" }), "rounded-xl text-white")}
                        style={{ backgroundColor: primaryColor }}
                      >
                        View Course
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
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
    </div>
  );
}
