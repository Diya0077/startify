"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CheckCircle2,
  DollarSign,
  Edit3,
  ExternalLink,
  FolderPlus,
  Globe,
  GraduationCap,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
  Video,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import {
  buildDefaultLayoutTree,
  nextTreeNodeId,
  resolveStorefrontHref,
  type ContainerNode,
  type LayoutTree,
} from "@/lib/constants/elementor-tree";
import { formatMoney } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmAlertDialog } from "@/components/ui/confirm-alert-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

interface BusinessCourse {
  id: string;
  title: string;
  slug: string;
  subtitle?: string;
  description: string;
  thumbnailUrl?: string;
  previewVideoUrl?: string;
  previewVideoProvider?: "YOUTUBE" | "VIMEO" | "MP4" | "NONE";
  instructorName: string;
  instructorBio?: string;
  priceMinor: number;
  discountedPriceMinor?: number;
  currency: string;
  durationText: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  category: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  totalLessons: number;
  totalDurationMinutes: number;
}

interface LessonResourceInput {
  id: string;
  title: string;
  url: string;
  type: "PDF" | "LINK" | "ASSIGNMENT";
}

interface CourseLessonItem {
  id: string;
  sectionId: string;
  title: string;
  description?: string;
  durationMinutes: number;
  isFreePreview: boolean;
  videoUrl?: string;
  videoProvider: "YOUTUBE" | "VIMEO" | "MP4" | "NONE";
  resources: LessonResourceInput[];
}

interface CourseSectionItem {
  id: string;
  title: string;
  order: number;
  lessons: CourseLessonItem[];
}

interface AnalyticsPayload {
  stats: {
    totalStudents: number;
    totalEnrollments: number;
    completedCourses: number;
    totalRevenueMinor: number;
    totalCreatorEarningsMinor?: number;
    totalPlatformFeeMinor?: number;
    commissionRatePct?: number;
  };
  courseWise: Array<{
    id: string;
    title: string;
    enrollments: number;
    revenueMinor: number;
    creatorEarningsMinor?: number;
    status: string;
  }>;
  enrollments: Array<{
    id: string;
    courseId: string;
    courseTitle: string;
    learnerUserId: string;
    learnerName: string;
    learnerEmail: string;
    status: "ACTIVE" | "COMPLETED" | "REVOKED" | "REFUNDED" | "PENDING";
    accessSource: string;
    percentComplete: number;
    enrolledAt: string;
  }>;
}

export default function BusinessCoursesPage() {
  const [courses, setCourses] = useState<BusinessCourse[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [curriculumSections, setCurriculumSections] = useState<CourseSectionItem[]>([]);
  const [loadingCurriculum, setLoadingCurriculum] = useState(false);

  // Create Course state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [cTitle, setCTitle] = useState("");
  const [cSubtitle, setCSubtitle] = useState("");
  const [cDescription, setCDescription] = useState("");
  const [cInstructor, setCInstructor] = useState("");
  const [cThumbnail, setCThumbnail] = useState("");
  const [cPreviewVideo, setCPreviewVideo] = useState("");
  const [cPriceInr, setCPriceInr] = useState("1999");
  const [cDiscountInr, setCDiscountInr] = useState("");
  const [cDuration, setCDuration] = useState("8 Weeks");
  const [cLevel, setCLevel] = useState<"Beginner" | "Intermediate" | "Advanced">("Beginner");
  const [cCategory, setCCategory] = useState("Technology");

  // Curriculum section & lesson forms
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [lessonTargetSectionId, setLessonTargetSectionId] = useState<string | null>(null);
  const [lTitle, setLTitle] = useState("");
  const [lDescription, setLDescription] = useState("");
  const [lDuration, setLDuration] = useState("15");
  const [lVideoUrl, setLVideoUrl] = useState("");
  const [lFreePreview, setLFreePreview] = useState(false);
  const [lResTitle, setLResTitle] = useState("");
  const [lResUrl, setLResUrl] = useState("");
  const [lResType, setLResType] = useState<"PDF" | "LINK" | "ASSIGNMENT">("PDF");
  const [savingCurriculum, setSavingCurriculum] = useState(false);

  const [editPreviewVideo, setEditPreviewVideo] = useState("");
  const [savingPreviewVideo, setSavingPreviewVideo] = useState(false);

  // Manual Enrollment state
  const [manualCourseId, setManualCourseId] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [enrollingManual, setEnrollingManual] = useState(false);

  const [siteSlug, setSiteSlug] = useState<string | null>(null);
  const [syncingWebsite, setSyncingWebsite] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const [coursesRes, analyticsRes] = await Promise.all([
        apiFetch<{ courses: BusinessCourse[] }>("/api/lms/courses"),
        apiFetch<AnalyticsPayload>("/api/lms/enrollments"),
      ]);
      setCourses(coursesRes.courses);
      setAnalytics(analyticsRes);
      setManualCourseId((prev) => prev || coursesRes.courses[0]?.id || "");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load LMS data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ courses: BusinessCourse[] }>("/api/lms/courses"),
      apiFetch<AnalyticsPayload>("/api/lms/enrollments"),
      apiFetch<{ website?: { slug?: string } }>("/api/website").catch(() => null),
    ])
      .then(([coursesRes, analyticsRes, siteRes]) => {
        if (!active) return;
        setCourses(coursesRes.courses);
        setAnalytics(analyticsRes);
        setManualCourseId((prev) => prev || coursesRes.courses[0]?.id || "");
        if (siteRes?.website?.slug) setSiteSlug(siteRes.website.slug);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err instanceof Error ? err.message : "Failed to load LMS data");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function loadCurriculum(courseId: string) {
    setSelectedCourseId(courseId);
    setLoadingCurriculum(true);
    try {
      const res = await apiFetch<{
        course: BusinessCourse;
        sections: CourseSectionItem[];
      }>(`/api/lms/courses/${courseId}`);
      setCurriculumSections(res.sections);
      setEditPreviewVideo(res.course.previewVideoUrl || "");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load curriculum");
    } finally {
      setLoadingCurriculum(false);
    }
  }

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    setCreatingCourse(true);
    try {
      const priceMinor = Math.max(0, Math.round(Number(cPriceInr || 0) * 100));
      const discountedPriceMinor =
        cDiscountInr.trim() !== "" ? Math.max(0, Math.round(Number(cDiscountInr) * 100)) : undefined;

      await apiFetch("/api/lms/courses", {
        method: "POST",
        body: JSON.stringify({
          title: cTitle,
          subtitle: cSubtitle || undefined,
          description: cDescription,
          thumbnailUrl: cThumbnail || undefined,
          previewVideoUrl: cPreviewVideo || undefined,
          instructorName: cInstructor,
          priceMinor,
          discountedPriceMinor,
          durationText: cDuration,
          level: cLevel,
          category: cCategory,
          status: "PUBLISHED",
        }),
      });
      toast.success("Course created and published!");
      setCTitle("");
      setCSubtitle("");
      setCDescription("");
      setCPreviewVideo("");
      setShowCreateForm(false);
      await fetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create course");
    } finally {
      setCreatingCourse(false);
    }
  }

  async function handleStatusChange(courseId: string, status: "DRAFT" | "PUBLISHED" | "ARCHIVED") {
    try {
      await apiFetch(`/api/lms/courses/${courseId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast.success(`Course moved to ${status}`);
      await fetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  function handleDeleteCourse(courseId: string, title?: string) {
    setConfirmState({
      title: "Delete Course?",
      description: `Delete "${title || "this course"}" along with its sections and lessons? This action cannot be undone.`,
      confirmLabel: "Delete Course",
      action: async () => {
        try {
          await apiFetch(`/api/lms/courses/${courseId}`, { method: "DELETE" });
          toast.success("Course deleted");
          if (selectedCourseId === courseId) setSelectedCourseId(null);
          await fetchAll();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Delete failed");
        }
      },
    });
  }

  async function handleAddSection(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId || !newSectionTitle.trim()) return;
    setSavingCurriculum(true);
    try {
      await apiFetch(`/api/lms/courses/${selectedCourseId}`, {
        method: "POST",
        body: JSON.stringify({
          action: "upsert_section",
          title: newSectionTitle.trim(),
          order: curriculumSections.length,
        }),
      });
      setNewSectionTitle("");
      await loadCurriculum(selectedCourseId);
      toast.success("Section added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add section");
    } finally {
      setSavingCurriculum(false);
    }
  }

  function handleDeleteSection(sectionId: string, title?: string) {
    if (!selectedCourseId) return;
    setConfirmState({
      title: "Delete Section?",
      description: `Delete section "${title || "this section"}" and its lessons? This action cannot be undone.`,
      confirmLabel: "Delete Section",
      action: async () => {
        try {
          await apiFetch(`/api/lms/courses/${selectedCourseId}`, {
            method: "POST",
            body: JSON.stringify({ action: "delete_section", sectionId }),
          });
          await loadCurriculum(selectedCourseId);
          await fetchAll();
          toast.success("Section deleted");
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Failed to delete section");
        }
      },
    });
  }

  async function handleAddLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId || !lessonTargetSectionId || !lTitle.trim()) return;
    setSavingCurriculum(true);
    try {
      const resources: LessonResourceInput[] =
        lResTitle.trim() && lResUrl.trim()
          ? [{ id: `res-${Date.now()}`, title: lResTitle.trim(), url: lResUrl.trim(), type: lResType }]
          : [];

      await apiFetch(`/api/lms/courses/${selectedCourseId}`, {
        method: "POST",
        body: JSON.stringify({
          action: "upsert_lesson",
          sectionId: lessonTargetSectionId,
          title: lTitle.trim(),
          description: lDescription.trim() || undefined,
          durationMinutes: Number(lDuration || 10),
          isFreePreview: lFreePreview,
          videoUrl: lVideoUrl.trim() || undefined,
          resources,
        }),
      });
      setLTitle("");
      setLDescription("");
      setLVideoUrl("");
      setLResTitle("");
      setLResUrl("");
      setLFreePreview(false);
      setLessonTargetSectionId(null);
      await loadCurriculum(selectedCourseId);
      await fetchAll();
      toast.success("Lesson saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save lesson");
    } finally {
      setSavingCurriculum(false);
    }
  }

  function handleDeleteLesson(lessonId: string, title?: string) {
    if (!selectedCourseId) return;
    setConfirmState({
      title: "Delete Lesson?",
      description: `Delete lesson "${title || "this lesson"}"?`,
      confirmLabel: "Delete Lesson",
      action: async () => {
        try {
          await apiFetch(`/api/lms/courses/${selectedCourseId}`, {
            method: "POST",
            body: JSON.stringify({ action: "delete_lesson", lessonId }),
          });
          await loadCurriculum(selectedCourseId);
          await fetchAll();
          toast.success("Lesson deleted");
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Failed to delete lesson");
        }
      },
    });
  }

  async function handleSaveCoursePreviewVideo(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId) return;
    setSavingPreviewVideo(true);
    try {
      await apiFetch(`/api/lms/courses/${selectedCourseId}`, {
        method: "PATCH",
        body: JSON.stringify({ previewVideoUrl: editPreviewVideo.trim() }),
      });
      toast.success("Course preview video updated!");
      await fetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save preview video");
    } finally {
      setSavingPreviewVideo(false);
    }
  }

  async function handleManualEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!manualCourseId || !manualEmail.trim()) return;
    setEnrollingManual(true);
    try {
      await apiFetch("/api/lms/enrollments", {
        method: "POST",
        body: JSON.stringify({ courseId: manualCourseId, email: manualEmail.trim() }),
      });
      toast.success("Learner enrolled successfully");
      setManualEmail("");
      await fetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Manual enrollment failed");
    } finally {
      setEnrollingManual(false);
    }
  }

  async function handleUpdateEnrollment(
    enrollmentId: string,
    status: "ACTIVE" | "REVOKED" | "REFUNDED"
  ) {
    try {
      await apiFetch("/api/lms/enrollments", {
        method: "PATCH",
        body: JSON.stringify({ enrollmentId, status }),
      });
      toast.success(`Enrollment updated to ${status}`);
      await fetchAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function handleAddCoursesToWebsite() {
    setSyncingWebsite(true);
    try {
      const siteRes = await apiFetch<{
        website: {
          slug: string;
          sections: {
            navbar?: {
              links?: Array<{ id: string; label: string; href: string }>;
              [key: string]: unknown;
            };
            layoutTree?: LayoutTree;
            showServices?: boolean;
            showCourses?: boolean;
            showGallery?: boolean;
            showTestimonials?: boolean;
            showFaqs?: boolean;
            showContactForm?: boolean;
            [key: string]: unknown;
          };
        };
      }>("/api/website");

      const w = siteRes.website;
      const tree = w.sections.layoutTree?.rootId
        ? structuredClone(w.sections.layoutTree)
        : buildDefaultLayoutTree(w.sections);

      const hasCoursesWidget = Object.values(tree.nodes).some(
        (n) => n.kind === "widget" && n.widgetType === "courses"
      );
      if (!hasCoursesWidget) {
        const cId = nextTreeNodeId("courses");
        tree.nodes[cId] = {
          id: cId,
          kind: "widget",
          widgetType: "courses",
          label: "Courses Catalog (LMS)",
          settings: {
            heading: "Featured Courses & Cohorts",
            subheadline:
              "Enroll online with video modules, downloadable resources, and Startify student access.",
          },
        };
        const rootNode = tree.nodes[tree.rootId] as ContainerNode | undefined;
        if (rootNode && rootNode.kind === "container") {
          rootNode.children.splice(Math.min(1, rootNode.children.length), 0, cId);
        }
      }

      const existingLinks = w.sections.navbar?.links ?? [];
      const nextLinks = [...existingLinks];
      if (!nextLinks.some((l) => l.href.includes("/courses"))) {
        nextLinks.unshift({
          id: `nav-courses-${Date.now().toString(36)}`,
          label: "Courses",
          href: resolveStorefrontHref("/courses", w.slug),
        });
      }

      await apiFetch("/api/website", {
        method: "PATCH",
        body: JSON.stringify({
          sections: {
            navbar: {
              ...(w.sections.navbar ?? {}),
              links: nextLinks,
            },
            layoutTree: tree,
          },
        }),
      });
      setSiteSlug(w.slug);
      toast.success("Added Courses section & navbar link to your website!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update website layout");
    } finally {
      setSyncingWebsite(false);
    }
  }

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || null;

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Loading Course Management & Student Analytics...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <GraduationCap className="h-6 w-6 text-primary" />
            Courses & Student LMS
          </h1>
          <p className="text-sm text-muted-foreground">
            Create courses, structure video lessons, manage student enrollments, and track revenue.
          </p>
        </div>

        <Button onClick={() => setShowCreateForm((v) => !v)} className="rounded-xl">
          <Plus className="mr-1.5 h-4 w-4" />
          {showCreateForm ? "Close Form" : "New Course"}
        </Button>
      </div>

      {siteSlug && (
        <Card className="rounded-2xl border-blue-500/20 bg-blue-500/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="space-y-0.5">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Public Course Storefront & Student Portal
              </p>
              <p className="text-xs text-muted-foreground">
                Public catalog: <code className="font-mono">/site/{siteSlug}/courses</code> · Student Sign Up:{" "}
                <code className="font-mono">/learn/sign-up</code>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={syncingWebsite}
                onClick={handleAddCoursesToWebsite}
                className="rounded-xl"
              >
                {syncingWebsite ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Globe className="mr-1.5 h-3.5 w-3.5 text-primary" />
                )}
                Place Courses on Home Page
              </Button>
              <Link
                href={`/site/${siteSlug}/courses`}
                target="_blank"
                className={buttonVariants({ size: "sm", variant: "outline" }) + " rounded-xl"}
              >
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                Open Public Courses
              </Link>
              <Link
                href={`/learn/sign-up?next=${encodeURIComponent(`/site/${siteSlug}/courses`)}`}
                target="_blank"
                className={buttonVariants({ size: "sm" }) + " rounded-xl"}
              >
                <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                Student Sign Up Page
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {showCreateForm && (
        <Card className="rounded-2xl border-primary/20">
          <CardHeader>
            <CardTitle className="text-base">Create a New Course</CardTitle>
            <CardDescription>
              Courses created here appear automatically on your public `/courses` catalog when published.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateCourse} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Course Title *</Label>
                <Input
                  required
                  placeholder="Full Stack Web Development Cohort"
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Instructor Name *</Label>
                <Input
                  required
                  placeholder="Prof. Akash Verma"
                  value={cInstructor}
                  onChange={(e) => setCInstructor(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Short Subtitle</Label>
                <Input
                  placeholder="Build production TypeScript, Next.js & database apps from scratch"
                  value={cSubtitle}
                  onChange={(e) => setCSubtitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Course Description *</Label>
                <Textarea
                  required
                  rows={3}
                  placeholder="Explain outcomes, projects covered, and certification details..."
                  value={cDescription}
                  onChange={(e) => setCDescription(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Price (INR)</Label>
                <Input
                  type="number"
                  min={0}
                  value={cPriceInr}
                  onChange={(e) => setCPriceInr(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Discounted Price (INR, optional)</Label>
                <Input
                  type="number"
                  min={0}
                  placeholder="Leave blank if no discount"
                  value={cDiscountInr}
                  onChange={(e) => setCDiscountInr(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Thumbnail Image URL</Label>
                <Input
                  placeholder="https://images.unsplash.com/..."
                  value={cThumbnail}
                  onChange={(e) => setCThumbnail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Promo / Preview Video URL (optional)</Label>
                <Input
                  placeholder="https://youtube.com/watch?v=... or Vimeo or MP4"
                  value={cPreviewVideo}
                  onChange={(e) => setCPreviewVideo(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1.5">
                  <Label>Duration</Label>
                  <Input value={cDuration} onChange={(e) => setCDuration(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Level</Label>
                  <Select value={cLevel} onValueChange={(v) => setCLevel(v as typeof cLevel)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Beginner">Beginner</SelectItem>
                      <SelectItem value="Intermediate">Intermediate</SelectItem>
                      <SelectItem value="Advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Input value={cCategory} onChange={(e) => setCCategory(e.target.value)} />
                </div>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={creatingCourse} className="rounded-xl">
                  {creatingCourse && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create & Publish Course
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="courses" className="space-y-5">
        <TabsList className="rounded-xl">
          <TabsTrigger value="courses">Courses & Curriculum ({courses.length})</TabsTrigger>
          <TabsTrigger value="students">
            Students & Analytics ({analytics?.stats.totalEnrollments ?? 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="courses" className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {courses.length === 0 ? (
              <Card className="rounded-2xl border-dashed p-8 text-center">
                <BookOpen className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                <p className="text-sm font-medium">No courses yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Create your first course or apply the Coaching Academy template in Website Studio to seed 3 sample courses.
                </p>
              </Card>
            ) : (
              courses.map((course) => {
                const effectiveMinor =
                  typeof course.discountedPriceMinor === "number"
                    ? course.discountedPriceMinor
                    : course.priceMinor;
                return (
                  <Card
                    key={course.id}
                    className={`rounded-2xl transition ${
                      selectedCourseId === course.id ? "ring-2 ring-primary" : ""
                    }`}
                  >
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant={course.status === "PUBLISHED" ? "default" : "secondary"}>
                              {course.status}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {course.totalLessons} lessons
                            </span>
                          </div>
                          <h3 className="mt-1.5 font-bold">{course.title}</h3>
                          <p className="text-xs text-muted-foreground">
                            {course.instructorName} ·{" "}
                            {effectiveMinor === 0 ? "Free" : formatMoney(effectiveMinor, course.currency)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant={selectedCourseId === course.id ? "default" : "outline"}
                          onClick={() => loadCurriculum(course.id)}
                          className="h-8 rounded-lg text-xs"
                        >
                          <Edit3 className="mr-1 h-3.5 w-3.5" />
                          Curriculum
                        </Button>
                        {course.status !== "PUBLISHED" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleStatusChange(course.id, "PUBLISHED")}
                            className="h-8 rounded-lg text-xs"
                          >
                            Publish
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleStatusChange(course.id, "ARCHIVED")}
                            className="h-8 rounded-lg text-xs"
                          >
                            <Archive className="mr-1 h-3.5 w-3.5" />
                            Archive
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteCourse(course.id, course.title)}
                          className="h-8 rounded-lg text-xs text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          <div className="lg:col-span-7">
            {!selectedCourse ? (
              <Card className="flex h-72 items-center justify-center rounded-2xl border-dashed text-center text-sm text-muted-foreground">
                Select a course on the left and click &ldquo;Curriculum&rdquo; to add sections, video lessons, and resources.
              </Card>
            ) : (
              <Card className="rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-lg">{selectedCourse.title} — Curriculum</CardTitle>
                  <CardDescription>
                    Add sections, safe YouTube/Vimeo/MP4 video lessons, and PDF/assignment resources.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <strong>Video Security Note:</strong> Unlisted YouTube URLs are{" "}
                      <strong>not DRM-protected</strong> and can be shared outside Startify if copied. For
                      strict DRM playback, integrate a private video host with signed URLs.
                    </div>
                  </div>

                  <form onSubmit={handleSaveCoursePreviewVideo} className="flex flex-wrap items-end gap-2 rounded-xl border border-border/70 bg-muted/30 p-3">
                    <div className="min-w-[220px] flex-1 space-y-1">
                      <Label className="text-xs">Course Promo / Preview Video URL (shown on upper Udemy-style card)</Label>
                      <Input
                        placeholder="https://youtube.com/watch?v=... or Vimeo / MP4"
                        value={editPreviewVideo}
                        onChange={(e) => setEditPreviewVideo(e.target.value)}
                      />
                    </div>
                    <Button type="submit" size="sm" variant="outline" disabled={savingPreviewVideo} className="rounded-xl">
                      {savingPreviewVideo && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                      Save Preview Video
                    </Button>
                  </form>

                  <form onSubmit={handleAddSection} className="flex gap-2">
                    <Input
                      placeholder="New section title (e.g. Module 1: Foundations)"
                      value={newSectionTitle}
                      onChange={(e) => setNewSectionTitle(e.target.value)}
                    />
                    <Button type="submit" disabled={savingCurriculum} className="rounded-xl">
                      <FolderPlus className="mr-1.5 h-4 w-4" />
                      Add Section
                    </Button>
                  </form>

                  {loadingCurriculum ? (
                    <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Loading sections...
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {curriculumSections.map((sec) => (
                        <div key={sec.id} className="rounded-2xl border border-border p-4">
                          <div className="mb-3 flex items-center justify-between">
                            <h4 className="font-bold">{sec.title}</h4>
                            <div className="flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setLessonTargetSectionId(sec.id)}
                                className="h-7 rounded-lg text-xs"
                              >
                                <Plus className="mr-1 h-3 w-3" />
                                Add Lesson
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDeleteSection(sec.id, sec.title)}
                                className="h-7 rounded-lg text-xs text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>

                          <div className="space-y-2">
                            {sec.lessons.map((lesson) => (
                              <div
                                key={lesson.id}
                                className="flex items-center justify-between rounded-xl bg-muted/40 px-3 py-2 text-xs"
                              >
                                <div className="flex items-center gap-2">
                                  <Video className="h-3.5 w-3.5 text-primary" />
                                  <span className="font-medium">{lesson.title}</span>
                                  {lesson.isFreePreview && <Badge variant="secondary">Preview</Badge>}
                                  <span className="text-muted-foreground">({lesson.durationMinutes}m)</span>
                                </div>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeleteLesson(lesson.id, lesson.title)}
                                  className="h-6 px-2 text-destructive"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            ))}
                          </div>

                          {lessonTargetSectionId === sec.id && (
                            <form
                              onSubmit={handleAddLesson}
                              className="mt-4 space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-3.5"
                            >
                              <div className="text-xs font-bold text-primary">New Lesson in {sec.title}</div>
                              <div className="grid gap-2 sm:grid-cols-3">
                                <Input
                                  required
                                  placeholder="Lesson title"
                                  value={lTitle}
                                  onChange={(e) => setLTitle(e.target.value)}
                                  className="sm:col-span-2"
                                />
                                <Input
                                  type="number"
                                  min={1}
                                  placeholder="Duration (min)"
                                  value={lDuration}
                                  onChange={(e) => setLDuration(e.target.value)}
                                />
                              </div>
                              <Input
                                placeholder="Video URL (https://youtube.com/watch?v=... or Vimeo or MP4)"
                                value={lVideoUrl}
                                onChange={(e) => setLVideoUrl(e.target.value)}
                              />
                              <Textarea
                                rows={2}
                                placeholder="Lesson notes / description"
                                value={lDescription}
                                onChange={(e) => setLDescription(e.target.value)}
                              />
                              <div className="grid gap-2 sm:grid-cols-3">
                                <Input
                                  placeholder="Optional resource title"
                                  value={lResTitle}
                                  onChange={(e) => setLResTitle(e.target.value)}
                                />
                                <Input
                                  placeholder="Optional PDF/Link URL"
                                  value={lResUrl}
                                  onChange={(e) => setLResUrl(e.target.value)}
                                />
                                <Select
                                  value={lResType}
                                  onValueChange={(v) => setLResType(v as typeof lResType)}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="PDF">PDF</SelectItem>
                                    <SelectItem value="LINK">Link</SelectItem>
                                    <SelectItem value="ASSIGNMENT">Assignment</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <label className="flex items-center gap-2 text-xs">
                                <input
                                  type="checkbox"
                                  checked={lFreePreview}
                                  onChange={(e) => setLFreePreview(e.target.checked)}
                                />
                                Allow as Free Preview on public course page
                              </label>
                              <div className="flex gap-2">
                                <Button type="submit" size="sm" disabled={savingCurriculum}>
                                  Save Lesson
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setLessonTargetSectionId(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </form>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="students" className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card className="rounded-2xl">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Users className="h-3.5 w-3.5 text-blue-600" />
                  Total Students
                </CardDescription>
                <CardTitle className="text-2xl">{analytics?.stats.totalStudents ?? 0}</CardTitle>
              </CardHeader>
            </Card>
            <Card className="rounded-2xl">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                  Active Enrollments
                </CardDescription>
                <CardTitle className="text-2xl">{analytics?.stats.totalEnrollments ?? 0}</CardTitle>
              </CardHeader>
            </Card>
            <Card className="rounded-2xl">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Completed Courses
                </CardDescription>
                <CardTitle className="text-2xl">{analytics?.stats.completedCourses ?? 0}</CardTitle>
              </CardHeader>
            </Card>
            <Card className="rounded-2xl">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <DollarSign className="h-3.5 w-3.5 text-amber-600" />
                  Your Earnings (80% Split)
                </CardDescription>
                <CardTitle className="text-2xl">
                  {formatMoney(
                    analytics?.stats.totalCreatorEarningsMinor ??
                      Math.round((analytics?.stats.totalRevenueMinor ?? 0) * 0.8),
                    "INR"
                  )}
                </CardTitle>
                <p className="text-[11px] text-muted-foreground">
                  Gross: {formatMoney(analytics?.stats.totalRevenueMinor ?? 0, "INR")} · Startify Fee (20%):{" "}
                  {formatMoney(
                    analytics?.stats.totalPlatformFeeMinor ??
                      Math.round((analytics?.stats.totalRevenueMinor ?? 0) * 0.2),
                    "INR"
                  )}
                </p>
              </CardHeader>
            </Card>
          </div>

          <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 px-4 py-3 text-xs text-muted-foreground">
            <strong className="text-foreground">Startify LMS Revenue Share (80% / 20%):</strong> Paid student enrollments
            processed through Startify Checkout credit <strong>80% net earnings</strong> to your business and allocate a{" "}
            <strong>20% Startify platform commission</strong> covering gateway fees and Startify Learn hosting (see{" "}
            <Link href="/terms" target="_blank" className="font-semibold text-primary hover:underline">
              Terms & Conditions
            </Link>
            ).
          </div>

          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserPlus className="h-4 w-4 text-primary" />
                Manual Enrollment
              </CardTitle>
              <CardDescription>
                Grant instant access to an existing Startify Learner account by email.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleManualEnroll} className="flex flex-wrap gap-3">
                <Select value={manualCourseId} onValueChange={(v) => v && setManualCourseId(v)}>
                  <SelectTrigger className="w-64 rounded-xl">
                    <SelectValue placeholder="Select course" />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="email"
                  required
                  placeholder="student@example.com"
                  value={manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  className="max-w-xs rounded-xl"
                />
                <Button type="submit" disabled={enrollingManual} className="rounded-xl">
                  {enrollingManual && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Grant Access
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Student Enrollments</CardTitle>
                <CardDescription>Only students enrolled in this business appear here.</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => fetchAll()} className="rounded-xl">
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Refresh
              </Button>
            </CardHeader>
            <CardContent>
              {analytics && analytics.enrollments.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No enrollments recorded yet.</p>
              ) : (
                <div className="divide-y divide-border">
                  {analytics?.enrollments.map((enr) => (
                    <div key={enr.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                      <div>
                        <div className="font-semibold">
                          {enr.learnerName}{" "}
                          <span className="text-xs font-normal text-muted-foreground">
                            ({enr.learnerEmail})
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {enr.courseTitle} · Progress: {enr.percentComplete}% · Source: {enr.accessSource}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={enr.status === "ACTIVE" || enr.status === "COMPLETED" ? "default" : "secondary"}>
                          {enr.status}
                        </Badge>
                        {enr.status !== "ACTIVE" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleUpdateEnrollment(enr.id, "ACTIVE")}
                            className="h-7 rounded-lg text-xs"
                          >
                            Restore
                          </Button>
                        )}
                        {enr.status === "ACTIVE" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleUpdateEnrollment(enr.id, "REVOKED")}
                              className="h-7 rounded-lg text-xs"
                            >
                              Revoke
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleUpdateEnrollment(enr.id, "REFUNDED")}
                              className="h-7 rounded-lg text-xs"
                            >
                              Mark Refunded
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
        </TabsContent>
      </Tabs>

      <ConfirmAlertDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open) setConfirmState(null);
        }}
        title={confirmState?.title || "Confirm Action"}
        description={confirmState?.description || ""}
        confirmLabel={confirmState?.confirmLabel || "Confirm"}
        loading={confirmBusy}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            await confirmState.action();
            setConfirmState(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />
    </div>
  );
}
