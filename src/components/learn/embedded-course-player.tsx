"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Code2,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  NotebookPen,
  PlayCircle,
  Video,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { LessonNotesEditor, getLessonNotesStorageKey } from "@/components/learn/lesson-notes-editor";
import { UnifiedVideoPlayer, type EmbedConfigPayload } from "@/components/lms/unified-video-player";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { VideoProvider } from "@/server/models/lms.model";

interface PlayerLesson {
  id: string;
  sectionId: string;
  title: string;
  description?: string;
  videoUrl?: string;
  videoProvider: VideoProvider;
  videoAvailabilityStatus?: string;
  embedConfig?: EmbedConfigPayload;
  durationMinutes: number;
  resources?: Array<{ id?: string; title: string; url: string; type: "PDF" | "LINK" | "ASSIGNMENT" }>;
}

function getSafeGoogleDrivePreviewUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (host === "drive.google.com") {
      const fileMatch = /\/file\/d\/([A-Za-z0-9_-]{10,120})/.exec(parsed.pathname);
      const id = fileMatch?.[1] || parsed.searchParams.get("id");
      if (id) {
        return `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`;
      }
      return null;
    }
    if (host === "docs.google.com") {
      const docsMatch = /^\/(document|presentation|spreadsheets)\/d\/([A-Za-z0-9_-]{10,120})/.exec(
        parsed.pathname
      );
      if (docsMatch) {
        return `https://docs.google.com/${docsMatch[1]}/d/${encodeURIComponent(docsMatch[2])}/preview`;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function isGoogleDriveUrl(rawUrl?: string): boolean {
  if (!rawUrl) return false;
  try {
    const host = new URL(rawUrl.trim()).hostname.toLowerCase();
    return host === "drive.google.com" || host === "docs.google.com";
  } catch {
    return false;
  }
}

interface PlayerData {
  business: { id: string; name: string; slug: string; logoUrl?: string; primaryColor?: string };
  course: { id: string; title: string; instructorName: string; category?: string };
  enrollment: { id: string; status: string };
  progress: { completedLessonIds: string[]; lastLessonId?: string; percentComplete: number };
  sections: Array<{ id: string; title: string; lessons: PlayerLesson[] }>;
}

export function EmbeddedCoursePlayer({
  courseId,
  accent,
  isDark,
  onBackToCourses,
  onOpenCompiler,
  onProgressUpdated,
}: {
  courseId: string;
  accent: string;
  isDark: boolean;
  onBackToCourses: () => void;
  onOpenCompiler?: () => void;
  onProgressUpdated?: (courseId: string, percentComplete: number, enrollmentStatus: string) => void;
}) {
  const [data, setData] = useState<PlayerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [deniedMessage, setDeniedMessage] = useState<string | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [updatingLesson, setUpdatingLesson] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [lessonTab, setLessonTab] = useState<"description" | "notes">("description");
  const [hasSavedNotes, setHasSavedNotes] = useState(false);
  const [expandedDriveResKey, setExpandedDriveResKey] = useState<string | null>(null);
  const [theaterMode, setTheaterMode] = useState(false);

  useEffect(() => {
    if (!courseId) return;
    let active = true;
    const t = setTimeout(() => {
      if (active) {
        setLoading(true);
        setDeniedMessage(null);
      }
      apiFetch<PlayerData>(`/api/learn/courses/${courseId}`)
        .then((res) => {
          if (!active) return;
          setData(res);
          const allLessons = res.sections.flatMap((s) => s.lessons);
          const preferred =
            allLessons.find((l) => l.id === res.progress.lastLessonId)?.id ||
            allLessons[0]?.id ||
            null;
          setActiveLessonId(preferred);
        })
        .catch((err) => {
          if (!active) return;
          setDeniedMessage(
            err instanceof ApiClientError ? err.message : "Course access denied."
          );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);

    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [courseId]);

  const flatLessons = useMemo(
    () => (data ? data.sections.flatMap((s) => s.lessons) : []),
    [data]
  );

  const activeIndex = flatLessons.findIndex((l) => l.id === activeLessonId);
  const activeLesson = activeIndex >= 0 ? flatLessons[activeIndex] : flatLessons[0] || null;
  const completedSet = new Set(data?.progress.completedLessonIds ?? []);
  const isActiveCompleted = activeLesson ? completedSet.has(activeLesson.id) : false;

  useEffect(() => {
    const lessonId = activeLesson?.id;
    const t = setTimeout(() => {
      setDescExpanded(false);
      if (!lessonId || typeof window === "undefined") {
        setHasSavedNotes(false);
        return;
      }
      try {
        setHasSavedNotes(
          Boolean(window.localStorage.getItem(getLessonNotesStorageKey(courseId, lessonId)))
        );
      } catch {
        setHasSavedNotes(false);
      }
    }, 0);
    return () => clearTimeout(t);
  }, [courseId, activeLesson?.id]);

  async function handleToggleComplete(lessonId: string, completed: boolean) {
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
      onProgressUpdated?.(courseId, res.percentComplete, res.enrollmentStatus);
      toast.success(completed ? "Lesson marked complete!" : "Marked incomplete");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update progress");
    } finally {
      setUpdatingLesson(false);
    }
  }

  if (loading) {
    return (
      <Card
        className={cn(
          "flex h-96 items-center justify-center rounded-3xl",
          isDark ? "border-slate-800 bg-slate-900 text-slate-300" : "bg-white text-slate-600"
        )}
      >
        <Loader2 className="mr-2 h-5 w-5 animate-spin" style={{ color: accent }} />
        Loading course player...
      </Card>
    );
  }

  if (deniedMessage || !data) {
    return (
      <Card
        className={cn(
          "mx-auto max-w-lg rounded-3xl p-8 text-center",
          isDark ? "border-slate-800 bg-slate-900 text-slate-100" : "bg-white text-slate-900"
        )}
      >
        <Lock className="mx-auto mb-3 h-10 w-10 text-amber-500" />
        <h2 className="text-lg font-bold">Enrollment Required</h2>
        <p className={cn("mt-2 text-sm", isDark ? "text-slate-400" : "text-slate-600")}>
          {deniedMessage || "You do not have an active enrollment for this course."}
        </p>
        <Button onClick={onBackToCourses} className="mt-5 rounded-xl text-white" style={{ backgroundColor: accent }}>
          Back to My Courses
        </Button>
      </Card>
    );
  }

  const courseAccent = data.business.primaryColor || accent;

  return (
    <div className="space-y-4">
      {/* Player Context Top Bar */}
      <div
        className={cn(
          "flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4",
          isDark ? "border-slate-800 bg-slate-900/90" : "border-slate-200 bg-white shadow-xs"
        )}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBackToCourses}
            className={cn(
              "shrink-0 rounded-xl",
              isDark && "border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
            )}
          >
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            All Courses
          </Button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-extrabold sm:text-base">{data.course.title}</h2>
            <p className={cn("truncate text-xs", isDark ? "text-slate-400" : "text-slate-500")}>
              {data.business.name} · Instructor: {data.course.instructorName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end sm:gap-3">
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setTheaterMode((v) => !v)}
            className={cn(
              "hidden cursor-pointer rounded-xl font-medium lg:inline-flex",
              isDark && "border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
            )}
          >
            {theaterMode ? (
              <>
                <Minimize2 className="mr-1.5 h-3.5 w-3.5" /> Exit Theater
              </>
            ) : (
              <>
                <Maximize2 className="mr-1.5 h-3.5 w-3.5" /> Theater Mode
              </>
            )}
          </Button>
          {onOpenCompiler &&
            data.course.category?.trim().toLowerCase() === "technology" && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={onOpenCompiler}
                className="cursor-pointer rounded-xl font-semibold"
                style={{ borderColor: `${accent}55`, color: accent }}
              >
                <Code2 className="mr-1.5 h-3.5 w-3.5" />
                Code Compiler
              </Button>
            )}
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "h-2 w-24 overflow-hidden rounded-full sm:w-36",
                isDark ? "bg-slate-800" : "bg-slate-100"
              )}
            >
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${data.progress.percentComplete}%` }}
              />
            </div>
            <span className="text-xs font-bold text-emerald-500">
              {data.progress.percentComplete}%
            </span>
          </div>
          {data.enrollment.status === "COMPLETED" && (
            <Badge className="border border-amber-500/40 bg-amber-500/15 text-amber-500">
              <Award className="mr-1 h-3 w-3" />
              Completed
            </Badge>
          )}
        </div>
      </div>

      {/* Main Split Grid: Spacious Video Stage + Compact Curriculum Panel */}
      <div
        className={cn(
          "grid gap-4 lg:gap-5",
          theaterMode ? "grid-cols-1" : "lg:grid-cols-[minmax(0,1fr)_310px] xl:grid-cols-[minmax(0,1fr)_350px]"
        )}
      >
        <div className="min-w-0 space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-black shadow-xl">
            {activeLesson ? (
              <UnifiedVideoPlayer
                key={activeLesson.id}
                title={activeLesson.title}
                provider={activeLesson.videoProvider}
                videoUrl={activeLesson.videoUrl}
                embedConfig={activeLesson.embedConfig}
                availabilityStatus={activeLesson.videoAvailabilityStatus}
              />
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center bg-slate-900 px-6 text-center">
                <Video className="mb-3 h-10 w-10 text-slate-500" />
                <p className="text-sm font-medium text-slate-300">
                  Select a lesson from the curriculum to start watching
                </p>
              </div>
            )}
          </div>

          {activeLesson && (
            <Card
              className={cn(
                "space-y-4 rounded-2xl p-5 sm:p-6",
                isDark ? "border-slate-800 bg-slate-900/80 text-slate-100" : "border-slate-200 bg-white"
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {activeLesson.videoProvider}
                    </Badge>
                    <span className={cn("text-xs", isDark ? "text-slate-400" : "text-slate-500")}>
                      {activeLesson.durationMinutes} min
                    </span>
                    {activeLesson.videoProvider === "YOUTUBE" && activeLesson.videoUrl && (
                      <a
                        href={activeLesson.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
                        style={{ color: courseAccent }}
                      >
                        Open on YouTube <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <h3 className="text-lg font-bold sm:text-xl">{activeLesson.title}</h3>
                </div>

                <Button
                  disabled={updatingLesson}
                  onClick={() => handleToggleComplete(activeLesson.id, !isActiveCompleted)}
                  variant={isActiveCompleted ? "secondary" : "default"}
                  className={cn(
                    "rounded-xl",
                    isActiveCompleted
                      ? "bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25 dark:text-emerald-300"
                      : "text-white"
                  )}
                  style={!isActiveCompleted ? { backgroundColor: courseAccent } : undefined}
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

              <Tabs
                value={lessonTab}
                onValueChange={(v) => v && setLessonTab(v as "description" | "notes")}
                className="space-y-3"
              >
                <TabsList
                  className={cn(
                    "grid w-full max-w-xs grid-cols-2",
                    isDark && "bg-slate-950 text-slate-300"
                  )}
                >
                  <TabsTrigger value="description" className="gap-1.5 text-xs">
                    <FileText className="h-3.5 w-3.5" /> Description
                  </TabsTrigger>
                  <TabsTrigger value="notes" className="gap-1.5 text-xs">
                    <NotebookPen className="h-3.5 w-3.5" />
                    My Notes
                    {hasSavedNotes && (
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: courseAccent }}
                      />
                    )}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="description" className="space-y-4">
                  {activeLesson.description ? (
                    <div className="space-y-2">
                      <p
                        className={cn(
                          "whitespace-pre-wrap text-sm leading-relaxed transition-all",
                          !descExpanded && "line-clamp-4",
                          isDark ? "text-slate-300" : "text-slate-600"
                        )}
                      >
                        {activeLesson.description}
                      </p>
                      {(activeLesson.description.length > 220 ||
                        activeLesson.description.split("\n").length > 4) && (
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() => setDescExpanded((v) => !v)}
                          className="h-7 cursor-pointer px-2 text-xs font-semibold"
                          style={{ color: courseAccent }}
                        >
                          {descExpanded ? (
                            <>
                              <ChevronUp className="mr-1 h-3.5 w-3.5" /> Show less
                            </>
                          ) : (
                            <>
                              <ChevronDown className="mr-1 h-3.5 w-3.5" /> Show full description
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <p className={cn("text-xs", isDark ? "text-slate-400" : "text-slate-500")}>
                      No written description provided for this lesson. Switch to My Notes to jot down key takeaways.
                    </p>
                  )}

                  {activeLesson.resources && activeLesson.resources.length > 0 && (
                    <div
                      className={cn(
                        "border-t pt-4",
                        isDark ? "border-slate-800" : "border-slate-100"
                      )}
                    >
                      <h4
                        className={cn(
                          "mb-2.5 text-xs font-semibold uppercase tracking-wider",
                          isDark ? "text-slate-400" : "text-slate-500"
                        )}
                      >
                        Study Notes, Google Drive Files &amp; Resources
                      </h4>
                      <div className="space-y-2.5">
                        {activeLesson.resources.map((res, idx) => {
                          const resKey = `${activeLesson.id}-${res.id || idx}`;
                          const drivePreviewUrl = getSafeGoogleDrivePreviewUrl(res.url);
                          const isDrive = isGoogleDriveUrl(res.url);
                          const isPreviewOpen = expandedDriveResKey === resKey && Boolean(drivePreviewUrl);

                          return (
                            <div
                              key={resKey}
                              className={cn(
                                "overflow-hidden rounded-xl border transition",
                                isDark
                                  ? "border-slate-800 bg-slate-950/70 text-slate-200"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                              )}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                  <FileText className="h-4 w-4 shrink-0" style={{ color: courseAccent }} />
                                  <span className="truncate font-medium">{res.title}</span>
                                  {isDrive && (
                                    <Badge
                                      variant="outline"
                                      className="shrink-0 text-[10px]"
                                      style={{ borderColor: `${courseAccent}55`, color: courseAccent }}
                                    >
                                      Google Drive
                                    </Badge>
                                  )}
                                  <Badge variant="secondary" className="shrink-0 text-[10px]">
                                    {res.type}
                                  </Badge>
                                </div>

                                <div className="flex shrink-0 items-center gap-1.5">
                                  {drivePreviewUrl && (
                                    <Button
                                      type="button"
                                      size="xs"
                                      variant={isPreviewOpen ? "default" : "outline"}
                                      onClick={() =>
                                        setExpandedDriveResKey(isPreviewOpen ? null : resKey)
                                      }
                                      className={cn(
                                        "h-7 cursor-pointer rounded-lg px-2.5 text-[11px]",
                                        isPreviewOpen && "text-white",
                                        !isPreviewOpen && isDark && "border-slate-700 bg-slate-900 text-slate-200"
                                      )}
                                      style={isPreviewOpen ? { backgroundColor: courseAccent } : undefined}
                                    >
                                      {isPreviewOpen ? "Hide Notes" : "Preview Notes"}
                                    </Button>
                                  )}
                                  <a
                                    href={res.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={cn(
                                      "inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition",
                                      isDark
                                        ? "border-slate-700 bg-slate-900 text-slate-200 hover:border-blue-500/50"
                                        : "border-slate-200 bg-white text-slate-700 hover:border-blue-500/50"
                                    )}
                                  >
                                    Open <ExternalLink className="h-3 w-3" />
                                  </a>
                                </div>
                              </div>

                              {isPreviewOpen && drivePreviewUrl && (
                                <div className={cn("border-t bg-black/5", isDark ? "border-slate-800" : "border-slate-200")}>
                                  <iframe
                                    src={drivePreviewUrl}
                                    title={res.title}
                                    className="h-[420px] w-full border-0 bg-white sm:h-[480px]"
                                    allow="autoplay"
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="notes">
                  <LessonNotesEditor
                    courseId={courseId}
                    lessonId={activeLesson.id}
                    lessonTitle={activeLesson.title}
                    accent={courseAccent}
                    isDark={isDark}
                    onNotesChange={setHasSavedNotes}
                  />
                </TabsContent>
              </Tabs>

              <div
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 border-t pt-4",
                  isDark ? "border-slate-800" : "border-slate-100"
                )}
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled={activeIndex <= 0}
                  onClick={() => activeIndex > 0 && setActiveLessonId(flatLessons[activeIndex - 1].id)}
                  className={cn(
                    "rounded-xl",
                    isDark && "border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                  )}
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
                  className={cn(
                    "rounded-xl",
                    isDark && "border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                  )}
                >
                  Next Lesson
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
          )}
        </div>

        <aside className="min-w-0">
          <Card
            className={cn(
              "overflow-hidden rounded-2xl",
              !theaterMode && "lg:sticky lg:top-4",
              isDark ? "border-slate-800 bg-slate-900/90" : "border-slate-200 bg-white"
            )}
          >
            <div
              className={cn(
                "flex items-center justify-between border-b px-4 py-3.5",
                isDark ? "border-slate-800" : "border-slate-100"
              )}
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                <GraduationCap className="h-4 w-4" style={{ color: courseAccent }} />
                Course Content
              </div>
              <span className={cn("text-xs", isDark ? "text-slate-400" : "text-slate-500")}>
                {completedSet.size}/{flatLessons.length} done
              </span>
            </div>

            <div
              className={cn(
                "max-h-[65vh] divide-y overflow-y-auto",
                isDark ? "divide-slate-800" : "divide-slate-100"
              )}
            >
              {data.sections.map((section, sIdx) => (
                <div key={section.id} className="p-3">
                  <div
                    className={cn(
                      "mb-2 px-1 text-[11px] font-bold uppercase tracking-wider",
                      isDark ? "text-slate-400" : "text-slate-500"
                    )}
                  >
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
                          className={cn(
                            "flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition",
                            selected
                              ? isDark
                                ? "bg-blue-600/20 text-blue-200 ring-1 ring-blue-500/40"
                                : "bg-blue-50 text-blue-900 ring-1 ring-blue-500/30"
                              : isDark
                                ? "text-slate-300 hover:bg-slate-800/70"
                                : "text-slate-700 hover:bg-slate-50"
                          )}
                        >
                          {done ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                          ) : (
                            <PlayCircle
                              className="mt-0.5 h-4 w-4 shrink-0"
                              style={selected ? { color: courseAccent } : undefined}
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="font-medium leading-snug">{lesson.title}</div>
                            <div
                              className={cn(
                                "mt-0.5 text-[11px]",
                                isDark ? "text-slate-500" : "text-slate-400"
                              )}
                            >
                              {lesson.durationMinutes} min · {lesson.videoProvider}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
