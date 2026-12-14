import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, GraduationCap, Sparkles, UserPlus } from "lucide-react";
import { isDatabaseConfigured } from "@/server/db/mongoose";
import { getPublicCoursesBySiteSlug } from "@/server/services/lms.service";
import { PublicCoursesCatalog } from "@/components/site/public-courses-catalog";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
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

  const serializedCourses = data.courses.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    subtitle: c.subtitle,
    description: c.description,
    thumbnailUrl: c.thumbnailUrl,
    previewVideoUrl: c.previewVideoUrl,
    instructorName: c.instructorName,
    priceMinor: c.priceMinor,
    discountedPriceMinor: c.discountedPriceMinor,
    currency: c.currency,
    durationText: c.durationText,
    level: c.level,
    category: c.category,
    totalLessons: c.totalLessons,
  }));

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
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition",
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
              className={cn(buttonVariants({ size: "sm" }), "rounded-xl text-white")}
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
        className={cn(
          "border-b py-10 sm:py-12",
          isDark ? "border-slate-800 bg-slate-900/60" : "border-slate-200 bg-white"
        )}
        style={{
          backgroundImage: `radial-gradient(circle at top right, ${primaryColor}24, transparent 55%)`,
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-end sm:px-6">
          <div>
            <Badge
              className="mb-3 rounded-full"
              style={{ backgroundColor: `${primaryColor}20`, color: primaryColor }}
            >
              <Sparkles className="mr-1 h-3 w-3" />
              Online Learning Catalog
            </Badge>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Courses at {businessName}
            </h2>
            <p className={cn("mt-2 max-w-2xl text-sm sm:text-base", isDark ? "text-slate-300" : "text-slate-600")}>
              Learn step-by-step with structured video lessons, downloadable resources, and lifetime access via your student account.
            </p>
          </div>

          <div
            className={cn(
              "inline-flex w-fit items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold",
              isDark ? "border-slate-800 bg-slate-950/70 text-slate-200" : "border-slate-200 bg-slate-50 text-slate-700"
            )}
          >
            <BookOpen className="h-4 w-4" style={{ color: primaryColor }} />
            <span>
              {serializedCourses.length}{" "}
              {serializedCourses.length === 1 ? "Course" : "Courses"} Available
            </span>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <PublicCoursesCatalog
          siteSlug={slug}
          primaryColor={primaryColor}
          isDark={isDark}
          courses={serializedCourses}
        />
      </main>

      <footer
        className={cn(
          "border-t px-4 py-6 text-xs",
          isDark ? "border-slate-800 bg-slate-950 text-slate-400" : "border-slate-200 bg-white text-slate-500"
        )}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <span>
            © {new Date().getFullYear()} {businessName}. All rights reserved.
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
