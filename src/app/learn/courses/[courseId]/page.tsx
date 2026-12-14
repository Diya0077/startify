"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  Lock,
  PlayCircle,
  Video,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface PlayerLesson {
  id: string;
  sectionId: string;
  title: string;
  description?: string;
  videoUrl?: string;
  videoProvider: "YOUTUBE" | "VIMEO" | "MP4" | "NONE";
  durationMinutes: number;
  resources?: Array<{ id?: string; title: string; url: string; type: "PDF" | "LINK" | "ASSIGNMENT" }>;
  quizQuestions?: Array<{ id: string; question: string; options: string[]; correctIndex: number }>;
}

interface PlayerData {
  business: { id: string; name: string; slug: string; logoUrl?: string; primaryColor?: string };
  course: { id: string; title: string; instructorName: string };
  enrollment: { id: string; status: string };
  progress: { completedLessonIds: string[]; lastLessonId?: string; percentComplete: number };
  sections: Array<{ id: string; title: string; lessons: PlayerLesson[] }>;
}

function getSafeEmbedUrl(provider: PlayerLesson["videoProvider"], rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (provider === "YOUTUBE") {
      let videoId = "";
      if (parsed.hostname === "youtu.be") {
        videoId = parsed.pathname.slice(1).split("/")[0] || "";
      } else {
        videoId = parsed.searchParams.get("v") || parsed.pathname.split("/").pop() || "";
      }
      return videoId ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}` : null;
    }
    if (provider === "VIMEO") {
      const videoId = parsed.pathname.split("/").filter(Boolean).pop() || "";
      return videoId ? `https://player.vimeo.com/video/${encodeURIComponent(videoId)}` : null;
    }
    return rawUrl;
  } catch {
    return null;
  }
}

export default function CoursePlayerPage() {
  const params = useParams<{ courseId: string }>();
  const router = useRouter();
  const courseId = params?.courseId;

  const [data, setData] = useState<PlayerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [deniedMessage, setDeniedMessage] = useState<string | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [updatingLesson, setUpdatingLesson] = useState(false);

  useEffect(() => {
    if (!courseId) return;
    let active = true;
    apiFetch<PlayerData>(`/api/learn/courses/${courseId}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        const allLessons = res.sections.flatMap((s) => s.lessons);
        const preferred =
          allLessons.find((l) => l.id === res.progress.lastLessonId)?.id || allLessons[0]?.id || null;
        setActiveLessonId(preferred);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          router.replace(`/learn/sign-in?next=/learn/courses/${courseId}`);
          return;
        }
        setDeniedMessage(err instanceof Error ? err.message : "Course access denied.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [courseId, router]);

  const flatLessons = useMemo(
    () => (data ? data.sections.flatMap((s) => s.lessons) : []),
    [data]
  );

  const activeIndex = flatLessons.findIndex((l) => l.id === activeLessonId);
  const activeLesson = activeIndex >= 0 ? flatLessons[activeIndex] : flatLessons[0] || null;
  const completedSet = new Set(data?.progress.completedLessonIds ?? []);
  const isActiveCompleted = activeLesson ? completedSet.has(activeLesson.id) : false;

  async function handleToggleComplete(lessonId: string, completed: boolean) {
    if (!courseId) return;
    setUpdatingLesson(true);
    try {
      const res = await apiFetch<{
        completedLessonIds: string[];
        percentComplete: number;
        enrollmentStatus: string;
      }>(`/api/learn/courses/${courseId}`, {
        method: "POST",
        body: JSON.stringify({ lessonId, completed }),
      });

      setData((prev) =>
        prev
          ? {
              ...prev,
              enrollment: { ...prev.enrollment, status: res.enrollmentStatus },
              progress: {
                ...prev.progress,
                completedLessonIds: res.completedLessonIds,
                percentComplete: res.percentComplete,
              },
            }
          : prev
      );
      toast.success(completed ? "Lesson marked complete!" : "Marked incomplete");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update progress");
    } finally {
      setUpdatingLesson(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-400" />
        Loading protected course workspace...
      </div>
    );
  }

  if (deniedMessage || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <Card className="max-w-md rounded-3xl p-8 text-center">
          <Lock className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <h1 className="text-xl font-bold text-slate-900">Enrollment Required</h1>
          <p className="mt-2 text-sm text-slate-600">
            {deniedMessage || "You do not have an active enrollment for this course."}
          </p>
          <Link
            href="/learn"
            className={cn(buttonVariants({ variant: "default" }), "mt-6 rounded-xl bg-blue-600 hover:bg-blue-700")}
          >
            Back to Startify Learn
          </Link>
        </Card>
      </div>
    );
  }

  const embedUrl = activeLesson ? getSafeEmbedUrl(activeLesson.videoProvider, activeLesson.videoUrl) : null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/learn"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "text-slate-300 hover:bg-slate-800 hover:text-white"
              )}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              My Courses
            </Link>
            <div className="h-5 w-px bg-slate-800" />
            <div className="flex items-center gap-2.5">
              {data.business.logoUrl ? (
                <Image
                  src={data.business.logoUrl}
                  alt={data.business.name}
                  width={30}
                  height={30}
                  className="h-7.5 w-7.5 rounded-lg object-cover"
                  unoptimized
                />
              ) : (
                <div
                  className="flex h-7.5 w-7.5 items-center justify-center rounded-lg text-xs font-black text-white"
                  style={{ backgroundColor: data.business.primaryColor || "#2563EB" }}
                >
                  {data.business.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <h1 className="line-clamp-1 text-sm font-bold text-white sm:text-base">{data.course.title}</h1>
                <p className="text-xs text-slate-400">{data.business.name}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-800 sm:w-36">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${data.progress.percentComplete}%` }}
                />
              </div>
              <span className="text-xs font-semibold text-emerald-400">
                {data.progress.percentComplete}%
              </span>
            </div>
            {data.enrollment.status === "COMPLETED" && (
              <Badge className="bg-amber-500/20 text-amber-300 border border-amber-500/40">
                <Award className="mr-1 h-3 w-3" />
                Completed
              </Badge>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-12 lg:p-6">
        <div className="space-y-5 lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-black shadow-2xl">
            {activeLesson && embedUrl ? (
              activeLesson.videoProvider === "MP4" ? (
                <video src={embedUrl} controls className="aspect-video w-full" />
              ) : (
                <iframe
                  src={embedUrl}
                  title={activeLesson.title}
                  className="aspect-video w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              )
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center bg-slate-900 px-6 text-center">
                <Video className="mb-3 h-10 w-10 text-slate-500" />
                <p className="text-sm font-medium text-slate-300">
                  {activeLesson ? "Text / Resource Lesson" : "Select a lesson from the curriculum"}
                </p>
              </div>
            )}
          </div>

          {activeLesson && (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white">{activeLesson.title}</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Duration: {activeLesson.durationMinutes} min · Instructor: {data.course.instructorName}
                  </p>
                </div>

                <Button
                  disabled={updatingLesson}
                  onClick={() => handleToggleComplete(activeLesson.id, !isActiveCompleted)}
                  variant={isActiveCompleted ? "secondary" : "default"}
                  className={
                    isActiveCompleted
                      ? "rounded-xl bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30"
                      : "rounded-xl bg-blue-600 hover:bg-blue-700"
                  }
                >
                  {updatingLesson ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : isActiveCompleted ? (
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                  ) : (
                    <Circle className="mr-2 h-4 w-4" />
                  )}
                  {isActiveCompleted ? "Completed" : "Mark as Complete"}
                </Button>
              </div>

              {activeLesson.description && (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                  {activeLesson.description}
                </p>
              )}

              {activeLesson.resources && activeLesson.resources.length > 0 && (
                <div className="border-t border-slate-800 pt-4">
                  <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Downloadable Resources & Assignments
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {activeLesson.resources.map((res, idx) => (
                      <a
                        key={`${res.url}-${idx}`}
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs text-slate-200 transition hover:border-blue-500/50"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <FileText className="h-4 w-4 shrink-0 text-blue-400" />
                          <span className="truncate">{res.title}</span>
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-slate-800 pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={activeIndex <= 0}
                  onClick={() => activeIndex > 0 && setActiveLessonId(flatLessons[activeIndex - 1].id)}
                  className="rounded-xl border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                >
                  <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                  Previous Lesson
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={activeIndex < 0 || activeIndex >= flatLessons.length - 1}
                  onClick={() =>
                    activeIndex < flatLessons.length - 1 &&
                    setActiveLessonId(flatLessons[activeIndex + 1].id)
                  }
                  className="rounded-xl border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                >
                  Next Lesson
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>

        <aside className="lg:col-span-4">
          <div className="sticky top-20 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <GraduationCap className="h-4 w-4 text-blue-400" />
                Course Content
              </div>
              <span className="text-xs text-slate-400">{flatLessons.length} lessons</span>
            </div>

            <div className="max-h-[70vh] divide-y divide-slate-800 overflow-y-auto">
              {data.sections.map((section, sIdx) => (
                <div key={section.id} className="p-3">
                  <div className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Section {sIdx + 1}: {section.title}
                  </div>
                  <div className="space-y-1">
                    {section.lessons.map((lesson) => {
                      const selected = activeLesson?.id === lesson.id;
                      const done = completedSet.has(lesson.id);
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => setActiveLessonId(lesson.id)}
                          className={`flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                            selected
                              ? "bg-blue-600/20 text-blue-200 ring-1 ring-blue-500/40"
                              : "text-slate-300 hover:bg-slate-800/70"
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                          ) : (
                            <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="font-medium leading-snug">{lesson.title}</div>
                            <div className="mt-0.5 text-[11px] text-slate-500">{lesson.durationMinutes} min</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <footer className="border-t border-slate-800/80 px-4 py-5 text-xs text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <span>© {new Date().getFullYear()} {data.business.name}. All rights reserved.</span>
          <Link href="/" className="inline-flex items-center gap-1.5 font-medium text-slate-300 hover:underline">
            <span>Powered by Startify</span>
            <Image src="/logo.png" alt="Startify" width={16} height={16} className="rounded" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
