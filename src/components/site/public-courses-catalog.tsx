"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Clock,
  GraduationCap,
  Play,
  Search,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { formatMoney } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface CatalogCourseItem {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  description: string;
  thumbnailUrl?: string;
  previewVideoUrl?: string;
  instructorName: string;
  priceMinor: number;
  discountedPriceMinor?: number;
  currency: string;
  durationText?: string;
  level: string;
  category: string;
  totalLessons: number;
}

export function PublicCoursesCatalog({
  siteSlug,
  primaryColor,
  isDark,
  courses,
}: {
  siteSlug: string;
  primaryColor: string;
  isDark: boolean;
  courses: CatalogCourseItem[];
}) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [priceFilter, setPriceFilter] = useState<"ALL" | "FREE" | "PAID">("ALL");

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const c of courses) {
      if (c.category) set.add(c.category);
    }
    return ["ALL", ...Array.from(set)];
  }, [courses]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter((c) => {
      if (selectedCategory !== "ALL" && c.category !== selectedCategory) return false;
      const effective =
        typeof c.discountedPriceMinor === "number" ? c.discountedPriceMinor : c.priceMinor;
      if (priceFilter === "FREE" && effective > 0) return false;
      if (priceFilter === "PAID" && effective <= 0) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.subtitle || "").toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.instructorName.toLowerCase().includes(q)
      );
    });
  }, [courses, query, selectedCategory, priceFilter]);

  if (courses.length === 0) {
    return (
      <Card
        className={cn(
          "rounded-3xl border-dashed p-12 text-center",
          isDark && "border-slate-800 bg-slate-900 text-slate-100"
        )}
      >
        <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-400" />
        <h3 className="text-lg font-bold">No published courses yet</h3>
        <p className={cn("mt-1 text-sm", isDark ? "text-slate-400" : "text-slate-500")}>
          Check back soon for new batches and online programs.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      {/* Filter & Search Bar */}
      <div
        className={cn(
          "flex flex-col gap-3 rounded-2xl border p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between",
          isDark ? "border-slate-800 bg-slate-900/80" : "border-slate-200/80 bg-white"
        )}
      >
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses, topics, or instructors..."
            className={cn(
              "h-9 rounded-xl pl-9 text-sm",
              isDark ? "border-slate-700 bg-slate-950 text-slate-100" : "bg-slate-50/70"
            )}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {categories.length > 2 &&
            categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <Button
                  key={cat}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "h-8 rounded-full px-3 text-xs font-medium",
                    !active && isDark && "border-slate-700 bg-slate-950 text-slate-300"
                  )}
                  style={active ? { backgroundColor: primaryColor, color: "#fff" } : undefined}
                >
                  {cat === "ALL" ? "All Topics" : cat}
                </Button>
              );
            })}

          <div
            className={cn(
              "inline-flex rounded-full border p-0.5 text-xs",
              isDark ? "border-slate-700 bg-slate-950" : "border-slate-200 bg-slate-50"
            )}
          >
            {(["ALL", "FREE", "PAID"] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setPriceFilter(tier)}
                className={cn(
                  "cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition",
                  priceFilter === tier
                    ? "text-white shadow-xs"
                    : isDark
                      ? "text-slate-400 hover:text-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                )}
                style={priceFilter === tier ? { backgroundColor: primaryColor } : undefined}
              >
                {tier === "ALL" ? "All" : tier === "FREE" ? "Free" : "Paid"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card
          className={cn(
            "rounded-3xl border-dashed p-12 text-center",
            isDark && "border-slate-800 bg-slate-900 text-slate-100"
          )}
        >
          <Sparkles className="mx-auto mb-3 h-8 w-8 text-slate-400" />
          <h3 className="text-base font-bold">No matching courses</h3>
          <p className={cn("mt-1 text-sm", isDark ? "text-slate-400" : "text-slate-500")}>
            Try clearing your search filter to explore all {courses.length} published courses.
          </p>
        </Card>
      ) : (
        <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((course) => {
            const effectiveMinor =
              typeof course.discountedPriceMinor === "number"
                ? course.discountedPriceMinor
                : course.priceMinor;
            const hasDiscount =
              typeof course.discountedPriceMinor === "number" &&
              course.discountedPriceMinor < course.priceMinor &&
              course.priceMinor > 0;
            const discountPct = hasDiscount
              ? Math.round(((course.priceMinor - effectiveMinor) / course.priceMinor) * 100)
              : 0;

            const summaryText = course.subtitle?.trim() || course.description;
            const courseHref = `/site/${siteSlug}/courses/${course.slug || course.id}`;

            return (
              <Card
                key={course.id}
                className={cn(
                  "group relative flex flex-col gap-0 overflow-hidden rounded-3xl border p-0 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl",
                  isDark
                    ? "border-slate-800/90 bg-slate-900/95 text-slate-100 hover:border-slate-700"
                    : "border-slate-200/90 bg-white text-slate-900 shadow-sm hover:border-slate-300"
                )}
              >
                {/* 16:9 Aspect Video Thumbnail */}
                <Link href={courseHref} className="relative aspect-video w-full overflow-hidden bg-slate-900">
                  {course.thumbnailUrl ? (
                    <Image
                      src={course.thumbnailUrl}
                      alt={course.title}
                      fill
                      className="object-cover transition duration-500 group-hover:scale-105"
                      unoptimized
                    />
                  ) : (
                    <div
                      className="flex h-full items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${primaryColor}25 0%, ${primaryColor}08 100%)`,
                        color: primaryColor,
                      }}
                    >
                      <GraduationCap className="h-12 w-12" />
                    </div>
                  )}

                  {/* Subtle gradient overlay for badge legibility */}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/25" />

                  <div className="absolute left-3.5 top-3.5 flex flex-wrap gap-1.5">
                    <Badge className="border-0 bg-slate-950/80 text-[11px] font-semibold text-white backdrop-blur-sm">
                      {course.level}
                    </Badge>
                    {course.category && (
                      <Badge className="border-0 bg-white/95 text-[11px] font-semibold text-slate-900 shadow-xs">
                        {course.category}
                      </Badge>
                    )}
                  </div>

                  {hasDiscount && discountPct > 0 && (
                    <Badge className="absolute right-3.5 top-3.5 border-0 bg-emerald-500 text-[11px] font-bold text-white shadow-sm">
                      {discountPct}% OFF
                    </Badge>
                  )}

                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-[11px] font-medium text-white/95">
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-0.5 backdrop-blur-sm">
                      <BookOpen className="h-3 w-3" />
                      {course.totalLessons} {course.totalLessons === 1 ? "lesson" : "lessons"}
                    </span>
                    {course.previewVideoUrl && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 backdrop-blur-sm">
                        <Play className="h-2.5 w-2.5 fill-current" />
                        Preview
                      </span>
                    )}
                  </div>
                </Link>

                <CardContent className="flex flex-1 flex-col justify-between gap-5 p-5 sm:p-6">
                  <div className="space-y-2.5">
                    <Link href={courseHref} className="block">
                      <h3 className="line-clamp-2 text-lg font-extrabold leading-snug tracking-tight transition group-hover:opacity-85">
                        {course.title}
                      </h3>
                    </Link>

                    <p
                      className={cn(
                        "line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed",
                        isDark ? "text-slate-400" : "text-slate-600"
                      )}
                    >
                      {summaryText}
                    </p>

                    <div
                      className={cn(
                        "flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs",
                        isDark ? "text-slate-400" : "text-slate-500"
                      )}
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span
                          className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: primaryColor }}
                        >
                          {course.instructorName.slice(0, 1).toUpperCase()}
                        </span>
                        <span className={isDark ? "text-slate-300" : "text-slate-700"}>
                          {course.instructorName}
                        </span>
                      </span>
                      {course.durationText && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {course.durationText}
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className={cn(
                      "flex items-center justify-between gap-3 border-t pt-4",
                      isDark ? "border-slate-800" : "border-slate-100"
                    )}
                  >
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-xl font-black tracking-tight">
                          {effectiveMinor === 0
                            ? "Free"
                            : formatMoney(effectiveMinor, course.currency)}
                        </span>
                        {hasDiscount && (
                          <span className="text-xs text-slate-400 line-through">
                            {formatMoney(course.priceMinor, course.currency)}
                          </span>
                        )}
                      </div>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 text-[10px] font-medium",
                          isDark ? "text-slate-400" : "text-slate-500"
                        )}
                      >
                        <UserCheck className="h-3 w-3 text-emerald-500" />
                        Certificate included
                      </span>
                    </div>

                    <Link
                      href={courseHref}
                      className={cn(
                        buttonVariants({ size: "sm" }),
                        "group/btn h-9 rounded-xl px-4 font-semibold text-white shadow-sm transition hover:opacity-95"
                      )}
                      style={{ backgroundColor: primaryColor }}
                    >
                      View Course
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover/btn:translate-x-0.5" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
