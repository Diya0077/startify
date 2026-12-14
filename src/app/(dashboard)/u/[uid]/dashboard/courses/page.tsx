"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CheckCircle2,
  Crown,
  DollarSign,
  Edit3,
  ExternalLink,
  FileText,
  FolderPlus,
  Globe,
  GraduationCap,
  Loader2,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  UserPlus,
  Users,
  Youtube,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import {
  SortableLessonRow,
  SortableSectionCard,
  type CurriculumLessonItem,
  type CurriculumResourceItem,
  type CurriculumSectionItem,
} from "@/components/lms/sortable-curriculum-items";
import { YouTubePlaylistWizard } from "@/components/lms/youtube-playlist-wizard";
import { VideoIntegrationsPanel } from "@/components/lms/video-integrations-panel";
import type { VideoProvider } from "@/server/models/lms.model";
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
  previewVideoProvider?: VideoProvider;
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

type LessonResourceInput = CurriculumResourceItem;
type CourseLessonItem = CurriculumLessonItem;
type CourseSectionItem = CurriculumSectionItem;

function normalizeResourceUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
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
  const params = useParams<{ uid?: string }>();
  const uid = params?.uid ?? "";

  const [courses, setCourses] = useState<BusinessCourse[]>([]);
  const [courseLimit, setCourseLimit] = useState<{
    planId: string;
    used: number;
    max: number | null;
  } | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [courseEditorTab, setCourseEditorTab] = useState<"curriculum" | "details">("curriculum");
  const [curriculumSections, setCurriculumSections] = useState<CourseSectionItem[]>([]);
  const [loadingCurriculum, setLoadingCurriculum] = useState(false);

  // Full Course Details Editor state
  const [savingCourseDetails, setSavingCourseDetails] = useState(false);
  const [eTitle, setETitle] = useState("");
  const [eSubtitle, setESubtitle] = useState("");
  const [eDescription, setEDescription] = useState("");
  const [eInstructor, setEInstructor] = useState("");
  const [eInstructorBio, setEInstructorBio] = useState("");
  const [eThumbnail, setEThumbnail] = useState("");
  const [ePreviewVideo, setEPreviewVideo] = useState("");
  const [ePriceInr, setEPriceInr] = useState("0");
  const [eDiscountInr, setEDiscountInr] = useState("");
  const [eDuration, setEDuration] = useState("Self-paced");
  const [eLevel, setELevel] = useState<"Beginner" | "Intermediate" | "Advanced">("Beginner");
  const [eCategory, setECategory] = useState("Technology");
  const [eStatus, setEStatus] = useState<"DRAFT" | "PUBLISHED" | "ARCHIVED">("DRAFT");

  // Create Course state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [cTitle, setCTitle] = useState("");
  const [cSubtitle, setCSubtitle] = useState("");
  const [cDescription, setCDescription] = useState("");
  const [cInstructor, setCInstructor] = useState("");
  const [cInstructorBio, setCInstructorBio] = useState("");
  const [cThumbnail, setCThumbnail] = useState("");
  const [cPreviewVideo, setCPreviewVideo] = useState("");
  const [cPriceInr, setCPriceInr] = useState("1999");
  const [cDiscountInr, setCDiscountInr] = useState("");
  const [cDuration, setCDuration] = useState("8 Weeks");
  const [cLevel, setCLevel] = useState<"Beginner" | "Intermediate" | "Advanced">("Beginner");
  const [cCategory, setCCategory] = useState("Technology");

  // Curriculum section & lesson forms
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [renamingSectionId, setRenamingSectionId] = useState<string | null>(null);
  const [renameSectionDraft, setRenameSectionDraft] = useState("");
  const [lessonTargetSectionId, setLessonTargetSectionId] = useState<string | null>(null);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lTitle, setLTitle] = useState("");
  const [lDescription, setLDescription] = useState("");
  const [lDuration, setLDuration] = useState("15");
  const [lVideoProvider, setLVideoProvider] = useState<VideoProvider>("YOUTUBE");
  const [lVideoUrl, setLVideoUrl] = useState("");
  const [inspectingVideo, setInspectingVideo] = useState(false);
  const [lFreePreview, setLFreePreview] = useState(false);
  const [showImportWizard, setShowImportWizard] = useState(false);
  const [lResources, setLResources] = useState<LessonResourceInput[]>([]);
  const [lResTitle, setLResTitle] = useState("");
  const [lResUrl, setLResUrl] = useState("");
  const [lResType, setLResType] = useState<"PDF" | "LINK" | "ASSIGNMENT">("PDF");
  const [savingCurriculum, setSavingCurriculum] = useState(false);

  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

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
        apiFetch<{
          courses: BusinessCourse[];
          courseLimit?: { planId: string; used: number; max: number | null };
        }>("/api/lms/courses"),
        apiFetch<AnalyticsPayload>("/api/lms/enrollments"),
      ]);
      setCourses(coursesRes.courses);
      if (coursesRes.courseLimit) setCourseLimit(coursesRes.courseLimit);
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
      apiFetch<{
        courses: BusinessCourse[];
        courseLimit?: { planId: string; used: number; max: number | null };
      }>("/api/lms/courses"),
      apiFetch<AnalyticsPayload>("/api/lms/enrollments"),
      apiFetch<{ website?: { slug?: string } }>("/api/website").catch(() => null),
    ])
      .then(([coursesRes, analyticsRes, siteRes]) => {
        if (!active) return;
        setCourses(coursesRes.courses);
        if (coursesRes.courseLimit) setCourseLimit(coursesRes.courseLimit);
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

  function populateCourseDetailsEditor(course: BusinessCourse) {
    setETitle(course.title || "");
    setESubtitle(course.subtitle || "");
    setEDescription(course.description || "");
    setEInstructor(course.instructorName || "");
    setEInstructorBio(course.instructorBio || "");
    setEThumbnail(course.thumbnailUrl || "");
    setEPreviewVideo(course.previewVideoUrl || "");
    setEPriceInr(String(Math.round((course.priceMinor || 0) / 100)));
    setEDiscountInr(
      typeof course.discountedPriceMinor === "number"
        ? String(Math.round(course.discountedPriceMinor / 100))
        : ""
    );
    setEDuration(course.durationText || "Self-paced");
    setELevel(course.level || "Beginner");
    setECategory(course.category || "General");
    setEStatus(course.status || "DRAFT");
  }

  async function loadCurriculum(
    courseId: string,
    preferredTab: "curriculum" | "details" = "curriculum"
  ) {
    setSelectedCourseId(courseId);
    setCourseEditorTab(preferredTab);
    setLoadingCurriculum(true);
    try {
      const res = await apiFetch<{
        course: BusinessCourse;
        sections: CourseSectionItem[];
      }>(`/api/lms/courses/${courseId}`);
      setCurriculumSections(res.sections);
      populateCourseDetailsEditor(res.course);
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
          instructorBio: cInstructorBio || undefined,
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
      setCInstructorBio("");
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
      const nextResources: LessonResourceInput[] = [...lResources];
      if (lResUrl.trim()) {
        const normalizedUrl = normalizeResourceUrlInput(lResUrl);
        nextResources.push({
          id: `res-${Date.now()}`,
          title:
            lResTitle.trim() ||
            (normalizedUrl.includes("drive.google.com") || normalizedUrl.includes("docs.google.com")
              ? "Google Drive Study Notes"
              : "Lesson Resource"),
          url: normalizedUrl,
          type: lResType,
        });
      }

      await apiFetch(`/api/lms/courses/${selectedCourseId}`, {
        method: "POST",
        body: JSON.stringify({
          action: "upsert_lesson",
          sectionId: lessonTargetSectionId,
          ...(editingLessonId ? { lessonId: editingLessonId } : {}),
          title: lTitle.trim(),
          description: lDescription.trim() || undefined,
          durationMinutes: Number(lDuration || 10),
          isFreePreview: lFreePreview,
          videoProvider: lVideoProvider,
          videoUrl: lVideoUrl.trim() || undefined,
          resources: nextResources,
        }),
      });
      setEditingLessonId(null);
      setLTitle("");
      setLDescription("");
      setLVideoUrl("");
      setLVideoProvider("YOUTUBE");
      setLResources([]);
      setLResTitle("");
      setLResUrl("");
      setLFreePreview(false);
      setLessonTargetSectionId(null);
      await loadCurriculum(selectedCourseId, "curriculum");
      await fetchAll();
      toast.success("Lesson saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save lesson");
    } finally {
      setSavingCurriculum(false);
    }
  }

  function handleAppendDraftResource() {
    if (!lResUrl.trim()) {
      toast.error("Paste a Google Drive shareable link or resource URL first");
      return;
    }
    const normalizedUrl = normalizeResourceUrlInput(lResUrl);
    const defaultTitle =
      normalizedUrl.includes("drive.google.com") || normalizedUrl.includes("docs.google.com")
        ? "Google Drive Study Notes"
        : "Lesson Resource";
    setLResources((prev) => [
      ...prev,
      {
        id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: lResTitle.trim() || defaultTitle,
        url: normalizedUrl,
        type: lResType,
      },
    ]);
    setLResTitle("");
    setLResUrl("");
  }

  async function handleSaveSectionRename(sectionId: string) {
    if (!selectedCourseId || !renameSectionDraft.trim()) return;
    try {
      await apiFetch(`/api/lms/courses/${selectedCourseId}`, {
        method: "POST",
        body: JSON.stringify({
          action: "upsert_section",
          sectionId,
          title: renameSectionDraft.trim(),
        }),
      });
      setRenamingSectionId(null);
      setRenameSectionDraft("");
      await loadCurriculum(selectedCourseId, "curriculum");
      toast.success("Module renamed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to rename module");
    }
  }

  async function handleSectionDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!selectedCourseId || !over || active.id === over.id) return;
    const oldIndex = curriculumSections.findIndex((s) => s.id === active.id);
    const newIndex = curriculumSections.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const prevSections = curriculumSections;
    const reordered = arrayMove(curriculumSections, oldIndex, newIndex).map((s, idx) => ({
      ...s,
      order: idx,
    }));
    setCurriculumSections(reordered);

    try {
      await apiFetch(`/api/lms/courses/${selectedCourseId}`, {
        method: "POST",
        body: JSON.stringify({
          action: "reorder_sections",
          sectionIds: reordered.map((s) => s.id),
        }),
      });
      toast.success("Module order updated");
    } catch (err) {
      setCurriculumSections(prevSections);
      toast.error(err instanceof Error ? err.message : "Could not reorder modules");
    }
  }

  async function handleLessonDragEnd(sectionId: string, event: DragEndEvent) {
    const { active, over } = event;
    if (!selectedCourseId || !over || active.id === over.id) return;
    const section = curriculumSections.find((s) => s.id === sectionId);
    if (!section) return;

    const oldIndex = section.lessons.findIndex((l) => l.id === active.id);
    const newIndex = section.lessons.findIndex((l) => l.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const prevSections = curriculumSections;
    const nextLessons = arrayMove(section.lessons, oldIndex, newIndex);
    const nextSections = curriculumSections.map((s) =>
      s.id === sectionId ? { ...s, lessons: nextLessons } : s
    );
    setCurriculumSections(nextSections);

    try {
      await apiFetch(`/api/lms/courses/${selectedCourseId}`, {
        method: "POST",
        body: JSON.stringify({
          action: "reorder_lessons",
          sections: [{ sectionId, lessonIds: nextLessons.map((l) => l.id) }],
        }),
      });
      toast.success("Lesson order updated");
    } catch (err) {
      setCurriculumSections(prevSections);
      toast.error(err instanceof Error ? err.message : "Could not reorder lessons");
    }
  }

  async function handleInspectLessonVideo() {
    if (!lVideoUrl.trim()) return;
    setInspectingVideo(true);
    try {
      const res = await apiFetch<{
        inspection: {
          provider: VideoProvider;
          normalizedUrl: string;
          metadata: {
            title?: string;
            description?: string;
            durationMinutes?: number;
            availabilityStatus: string;
            error?: string;
          };
        };
      }>("/api/lms/video/inspect", {
        method: "POST",
        body: JSON.stringify({
          provider: lVideoProvider !== "NONE" ? lVideoProvider : undefined,
          url: lVideoUrl.trim(),
        }),
      });
      const ins = res.inspection;
      setLVideoProvider(ins.provider);
      setLVideoUrl(ins.normalizedUrl);
      if (!lTitle.trim() && ins.metadata.title) setLTitle(ins.metadata.title);
      if (!lDescription.trim() && ins.metadata.description) {
        setLDescription(ins.metadata.description.slice(0, 1000));
      }
      if (ins.metadata.durationMinutes) setLDuration(String(ins.metadata.durationMinutes));
      if (ins.metadata.error) {
        toast.error(ins.metadata.error);
      } else {
        toast.success(`Verified ${ins.provider} (${ins.metadata.availabilityStatus})`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Video URL validation failed");
    } finally {
      setInspectingVideo(false);
    }
  }

  function startEditLesson(secId: string, lesson: CourseLessonItem) {
    setLessonTargetSectionId(secId);
    setEditingLessonId(lesson.id);
    setLTitle(lesson.title);
    setLDescription(lesson.description || "");
    setLDuration(String(lesson.durationMinutes || 10));
    setLVideoProvider(lesson.videoProvider || "YOUTUBE");
    setLVideoUrl(lesson.videoUrl || "");
    setLFreePreview(Boolean(lesson.isFreePreview));
    setLResources(Array.isArray(lesson.resources) ? [...lesson.resources] : []);
    setLResTitle("");
    setLResUrl("");
  }

  async function handleSaveCourseDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId) return;
    setSavingCourseDetails(true);
    try {
      const priceMinor = Math.max(0, Math.round(Number(ePriceInr || 0) * 100));
      const discountedPriceMinor =
        eDiscountInr.trim() !== "" ? Math.max(0, Math.round(Number(eDiscountInr) * 100)) : null;

      await apiFetch(`/api/lms/courses/${selectedCourseId}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: eTitle.trim(),
          subtitle: eSubtitle.trim(),
          description: eDescription.trim(),
          instructorName: eInstructor.trim(),
          instructorBio: eInstructorBio.trim(),
          thumbnailUrl: eThumbnail.trim(),
          previewVideoUrl: ePreviewVideo.trim(),
          priceMinor,
          discountedPriceMinor,
          durationText: eDuration.trim() || "Self-paced",
          level: eLevel,
          category: eCategory.trim() || "General",
          status: eStatus,
        }),
      });
      toast.success("Course details & metadata saved!");
      await fetchAll();
      await loadCurriculum(selectedCourseId, "details");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update course details");
    } finally {
      setSavingCourseDetails(false);
    }
  }

  async function handleDeleteLesson(lessonId: string, title?: string) {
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

  const isCourseLimitReached =
    courseLimit !== null && courseLimit.max !== null && courseLimit.used >= courseLimit.max;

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

        <div className="flex flex-wrap items-center gap-2">
          {courseLimit && (
            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-1.5 text-xs">
              <span className="font-semibold">
                {courseLimit.used} / {courseLimit.max === null ? "∞" : courseLimit.max} Courses
              </span>
              <Badge variant="outline" className="text-[10px]">
                {courseLimit.planId}
              </Badge>
              {isCourseLimitReached && uid && (
                <Link
                  href={`/u/${uid}/dashboard/settings?tab=billing`}
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  <Crown className="h-3 w-3" /> Upgrade
                </Link>
              )}
            </div>
          )}
          <Button
            variant="outline"
            onClick={() => {
              if (isCourseLimitReached) {
                toast.error(
                  `Your ${courseLimit?.planId} plan limit (${courseLimit?.max} courses) is reached. Upgrade to Starter (50 courses) or Growth (Unlimited).`
                );
                return;
              }
              setShowImportWizard((v) => !v);
              setShowCreateForm(false);
            }}
            className="rounded-xl"
          >
            <Youtube className="mr-1.5 h-4 w-4 text-rose-500" />
            Import Course → YouTube Playlist
          </Button>
          <Button
            onClick={() => {
              if (isCourseLimitReached) {
                toast.error(
                  `Your ${courseLimit?.planId} plan allows up to ${courseLimit?.max} courses. Upgrade to Starter (50) or Growth (Unlimited).`
                );
                return;
              }
              setShowCreateForm((v) => !v);
              setShowImportWizard(false);
            }}
            className="rounded-xl"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            {showCreateForm ? "Close Form" : "New Course"}
          </Button>
        </div>
      </div>

      {isCourseLimitReached && (
        <Card className="rounded-2xl border-amber-500/30 bg-amber-500/10">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <Crown className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                You&apos;ve reached the <strong>{courseLimit?.max}-course</strong> limit on the{" "}
                <strong>{courseLimit?.planId}</strong> plan. Upgrade to <strong>Starter</strong> for
                50 courses or <strong>Growth</strong> for unlimited courses.
              </span>
            </div>
            {uid && (
              <Link
                href={`/u/${uid}/dashboard/settings?tab=billing`}
                className={buttonVariants({ size: "sm" }) + " rounded-xl"}
              >
                Upgrade Plan
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {showImportWizard && (
        <YouTubePlaylistWizard
          onClose={() => setShowImportWizard(false)}
          onImported={async (courseId) => {
            setShowImportWizard(false);
            await fetchAll();
            await loadCurriculum(courseId);
          }}
        />
      )}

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
                <Label>Instructor Bio (optional)</Label>
                <Input
                  placeholder="Experience, credentials, or teaching background shown on course page"
                  value={cInstructorBio}
                  onChange={(e) => setCInstructorBio(e.target.value)}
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
          <TabsTrigger value="video-connections">External Video Connections</TabsTrigger>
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
                          variant={
                            selectedCourseId === course.id && courseEditorTab === "curriculum"
                              ? "default"
                              : "outline"
                          }
                          onClick={() => loadCurriculum(course.id, "curriculum")}
                          className="h-8 rounded-lg text-xs"
                        >
                          <Edit3 className="mr-1 h-3.5 w-3.5" />
                          Curriculum
                        </Button>
                        <Button
                          size="sm"
                          variant={
                            selectedCourseId === course.id && courseEditorTab === "details"
                              ? "default"
                              : "outline"
                          }
                          onClick={() => loadCurriculum(course.id, "details")}
                          className="h-8 rounded-lg text-xs"
                        >
                          <Settings2 className="mr-1 h-3.5 w-3.5" />
                          Edit Details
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
                Select a course on the left and click &ldquo;Curriculum&rdquo; or &ldquo;Edit Details&rdquo; to manage modules, lessons, and course metadata.
              </Card>
            ) : (
              <Card className="rounded-2xl">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-lg">{selectedCourse.title}</CardTitle>
                      <CardDescription>
                        Manage course metadata, instructor details, drag-and-drop modules &amp; lessons, and Google Drive notes.
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1">
                      <button
                        type="button"
                        onClick={() => setCourseEditorTab("curriculum")}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          courseEditorTab === "curriculum"
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Curriculum &amp; Reorder
                      </button>
                      <button
                        type="button"
                        onClick={() => setCourseEditorTab("details")}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          courseEditorTab === "details"
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Course Details &amp; Instructor
                      </button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5">
                  {courseEditorTab === "details" ? (
                    <form onSubmit={handleSaveCourseDetails} className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Course Title *</Label>
                        <Input
                          required
                          value={eTitle}
                          onChange={(e) => setETitle(e.target.value)}
                          placeholder="Full Stack Web Development"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Publication Status</Label>
                        <Select
                          value={eStatus}
                          onValueChange={(v) => setEStatus(v as typeof eStatus)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="DRAFT">Draft (Hidden from catalog)</SelectItem>
                            <SelectItem value="PUBLISHED">Published (Visible live)</SelectItem>
                            <SelectItem value="ARCHIVED">Archived</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label className="text-xs">Subtitle</Label>
                        <Input
                          value={eSubtitle}
                          onChange={(e) => setESubtitle(e.target.value)}
                          placeholder="One-line summary below title"
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label className="text-xs">About This Course (Description) *</Label>
                        <Textarea
                          required
                          rows={5}
                          value={eDescription}
                          onChange={(e) => setEDescription(e.target.value)}
                          placeholder="Explain what learners will master, prerequisites, and outcomes..."
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Instructor Name *</Label>
                        <Input
                          required
                          value={eInstructor}
                          onChange={(e) => setEInstructor(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Duration Text</Label>
                        <Input
                          value={eDuration}
                          onChange={(e) => setEDuration(e.target.value)}
                          placeholder="e.g. 12 Hours / Self-paced"
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label className="text-xs">Instructor Bio</Label>
                        <Textarea
                          rows={2}
                          value={eInstructorBio}
                          onChange={(e) => setEInstructorBio(e.target.value)}
                          placeholder="Instructor credentials and experience shown on course detail page"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Category</Label>
                        <Input
                          value={eCategory}
                          onChange={(e) => setECategory(e.target.value)}
                          placeholder="Technology, Coaching, Business..."
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Level</Label>
                        <Select
                          value={eLevel}
                          onValueChange={(v) => setELevel(v as typeof eLevel)}
                        >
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
                        <Label className="text-xs">Price (INR)</Label>
                        <Input
                          type="number"
                          min={0}
                          value={ePriceInr}
                          onChange={(e) => setEPriceInr(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Discounted Price (INR, optional)</Label>
                        <Input
                          type="number"
                          min={0}
                          placeholder="Leave blank if no discount"
                          value={eDiscountInr}
                          onChange={(e) => setEDiscountInr(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Thumbnail Image URL</Label>
                        <Input
                          value={eThumbnail}
                          onChange={(e) => setEThumbnail(e.target.value)}
                          placeholder="https://..."
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Promo / Preview Video URL</Label>
                        <Input
                          value={ePreviewVideo}
                          onChange={(e) => setEPreviewVideo(e.target.value)}
                          placeholder="https://youtube.com/watch?v=... or Vimeo or MP4"
                        />
                      </div>
                      <div className="flex justify-end sm:col-span-2">
                        <Button type="submit" disabled={savingCourseDetails} className="rounded-xl">
                          {savingCourseDetails && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Save Course Details
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700/40 dark:bg-amber-950/30 dark:text-amber-200">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <div>
                          <strong>Drag &amp; Drop Reordering + External Storage:</strong> Drag the
                          grip handle (<code className="font-mono">⋮⋮</code>) on any module or lesson to
                          reorder it immediately. Unlisted YouTube/Google Drive links remain hosted on
                          your own account.
                        </div>
                      </div>

                      <form onSubmit={handleAddSection} className="flex gap-2">
                        <Input
                          placeholder="New module / section title (e.g. Module 1: Foundations)"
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
                        <DndContext
                          sensors={dndSensors}
                          collisionDetection={closestCenter}
                          onDragEnd={handleSectionDragEnd}
                        >
                          <SortableContext
                            items={curriculumSections.map((s) => s.id)}
                            strategy={verticalListSortingStrategy}
                          >
                            <div className="space-y-4">
                              {curriculumSections.map((sec) => (
                                <SortableSectionCard
                                  key={sec.id}
                                  section={sec}
                                  isEditingTitle={renamingSectionId === sec.id}
                                  draftTitle={renameSectionDraft}
                                  onDraftTitleChange={setRenameSectionDraft}
                                  onStartRename={() => {
                                    setRenamingSectionId(sec.id);
                                    setRenameSectionDraft(sec.title);
                                  }}
                                  onSaveRename={() => handleSaveSectionRename(sec.id)}
                                  onCancelRename={() => {
                                    setRenamingSectionId(null);
                                    setRenameSectionDraft("");
                                  }}
                                  onAddLesson={() => {
                                    setEditingLessonId(null);
                                    setLTitle("");
                                    setLDescription("");
                                    setLDuration("15");
                                    setLVideoProvider("YOUTUBE");
                                    setLVideoUrl("");
                                    setLFreePreview(false);
                                    setLResources([]);
                                    setLResTitle("");
                                    setLResUrl("");
                                    setLessonTargetSectionId(sec.id);
                                  }}
                                  onDeleteSection={() => handleDeleteSection(sec.id, sec.title)}
                                >
                                  <DndContext
                                    sensors={dndSensors}
                                    collisionDetection={closestCenter}
                                    onDragEnd={(event) => handleLessonDragEnd(sec.id, event)}
                                  >
                                    <SortableContext
                                      items={sec.lessons.map((l) => l.id)}
                                      strategy={verticalListSortingStrategy}
                                    >
                                      <div className="space-y-2">
                                        {sec.lessons.length === 0 ? (
                                          <p className="rounded-xl border border-dashed border-border px-3 py-3 text-center text-xs text-muted-foreground">
                                            No lessons in this module yet. Click &ldquo;Add Lesson&rdquo; above.
                                          </p>
                                        ) : (
                                          sec.lessons.map((lesson) => (
                                            <SortableLessonRow
                                              key={lesson.id}
                                              lesson={lesson}
                                              onEdit={() => startEditLesson(sec.id, lesson)}
                                              onDelete={() =>
                                                handleDeleteLesson(lesson.id, lesson.title)
                                              }
                                            />
                                          ))
                                        )}
                                      </div>
                                    </SortableContext>
                                  </DndContext>

                                  {lessonTargetSectionId === sec.id && (
                                    <form
                                      onSubmit={handleAddLesson}
                                      className="mt-4 space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-3.5"
                                    >
                                      <div className="text-xs font-bold text-primary">
                                        {editingLessonId
                                          ? `Edit Lesson in ${sec.title}`
                                          : `New Lesson in ${sec.title}`}
                                      </div>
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
                                      <div className="grid gap-2 sm:grid-cols-12">
                                        <div className="sm:col-span-4">
                                          <Select
                                            value={lVideoProvider}
                                            onValueChange={(v) =>
                                              v && setLVideoProvider(v as VideoProvider)
                                            }
                                          >
                                            <SelectTrigger>
                                              <SelectValue placeholder="Video Source" />
                                            </SelectTrigger>
                                            <SelectContent>
                                              <SelectItem value="YOUTUBE">YouTube URL</SelectItem>
                                              <SelectItem value="VIMEO">Vimeo</SelectItem>
                                              <SelectItem value="GOOGLE_DRIVE">Google Drive</SelectItem>
                                              <SelectItem value="DROPBOX">Dropbox</SelectItem>
                                              <SelectItem value="IMAGEKIT">
                                                ImageKit (Creator)
                                              </SelectItem>
                                              <SelectItem value="MP4">Direct Video (.mp4)</SelectItem>
                                              <SelectItem value="NONE">
                                                Text / Notes Only
                                              </SelectItem>
                                            </SelectContent>
                                          </Select>
                                        </div>
                                        <div className="sm:col-span-6">
                                          <Input
                                            placeholder="Paste provider video or Google Drive link..."
                                            value={lVideoUrl}
                                            onChange={(e) => setLVideoUrl(e.target.value)}
                                          />
                                        </div>
                                        <div className="sm:col-span-2">
                                          <Button
                                            type="button"
                                            variant="outline"
                                            disabled={inspectingVideo || !lVideoUrl.trim()}
                                            onClick={handleInspectLessonVideo}
                                            className="w-full"
                                          >
                                            {inspectingVideo ? (
                                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            ) : (
                                              "Inspect"
                                            )}
                                          </Button>
                                        </div>
                                      </div>
                                      <Textarea
                                        rows={2}
                                        placeholder="Lesson description / overview"
                                        value={lDescription}
                                        onChange={(e) => setLDescription(e.target.value)}
                                      />

                                      <div className="space-y-2 rounded-xl border border-border/70 bg-background/80 p-3">
                                        <div className="flex items-center justify-between">
                                          <span className="flex items-center gap-1.5 text-xs font-semibold">
                                            <FileText className="h-3.5 w-3.5 text-primary" />
                                            Lesson Notes, Google Drive Shareable Links &amp; Files
                                          </span>
                                          <span className="text-[11px] text-muted-foreground">
                                            {lResources.length} attached
                                          </span>
                                        </div>

                                        {lResources.length > 0 && (
                                          <div className="space-y-1.5">
                                            {lResources.map((r) => (
                                              <div
                                                key={r.id}
                                                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs"
                                              >
                                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                                  <Badge variant="outline" className="text-[10px]">
                                                    {r.type}
                                                  </Badge>
                                                  <span className="truncate font-medium">
                                                    {r.title}
                                                  </span>
                                                  <span className="truncate text-[11px] text-muted-foreground">
                                                    {r.url}
                                                  </span>
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setLResources((prev) =>
                                                      prev.filter((item) => item.id !== r.id)
                                                    )
                                                  }
                                                  className="rounded p-1 text-destructive hover:bg-destructive/10"
                                                  aria-label={`Remove ${r.title}`}
                                                >
                                                  <Trash2 className="h-3 w-3" />
                                                </button>
                                              </div>
                                            ))}
                                          </div>
                                        )}

                                        <div className="grid gap-2 sm:grid-cols-12">
                                          <div className="sm:col-span-4">
                                            <Input
                                              placeholder="Notes title (e.g. Week 1 PDF)"
                                              value={lResTitle}
                                              onChange={(e) => setLResTitle(e.target.value)}
                                            />
                                          </div>
                                          <div className="sm:col-span-5">
                                            <Input
                                              placeholder="Paste Google Drive shareable link or URL..."
                                              value={lResUrl}
                                              onChange={(e) => setLResUrl(e.target.value)}
                                            />
                                          </div>
                                          <div className="sm:col-span-2">
                                            <Select
                                              value={lResType}
                                              onValueChange={(v) =>
                                                setLResType(v as typeof lResType)
                                              }
                                            >
                                              <SelectTrigger>
                                                <SelectValue />
                                              </SelectTrigger>
                                              <SelectContent>
                                                <SelectItem value="PDF">PDF / Notes</SelectItem>
                                                <SelectItem value="LINK">Drive / Link</SelectItem>
                                                <SelectItem value="ASSIGNMENT">Assignment</SelectItem>
                                              </SelectContent>
                                            </Select>
                                          </div>
                                          <div className="sm:col-span-1">
                                            <Button
                                              type="button"
                                              variant="outline"
                                              onClick={handleAppendDraftResource}
                                              title="Add note/resource"
                                              className="w-full px-0"
                                            >
                                              <Plus className="h-3.5 w-3.5" />
                                            </Button>
                                          </div>
                                        </div>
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
                                        <Button
                                          type="submit"
                                          size="sm"
                                          disabled={savingCurriculum}
                                        >
                                          Save Lesson
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => {
                                            setLessonTargetSectionId(null);
                                            setEditingLessonId(null);
                                            setLResources([]);
                                          }}
                                        >
                                          Cancel
                                        </Button>
                                      </div>
                                    </form>
                                  )}
                                </SortableSectionCard>
                              ))}
                            </div>
                          </SortableContext>
                        </DndContext>
                      )}
                    </>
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

        <TabsContent value="video-connections">
          <VideoIntegrationsPanel />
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
