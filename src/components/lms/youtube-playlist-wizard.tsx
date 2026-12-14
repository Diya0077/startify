"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Sparkles,
  Youtube,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";

interface PreviewLessonItem {
  position: number;
  videoId: string;
  title: string;
  description: string;
  durationMinutes: number;
  canonicalUrl: string;
  embedUrl: string;
  thumbnailUrl?: string;
  availabilityStatus: "AVAILABLE" | "UNAVAILABLE" | "DELETED" | "PRIVATE" | "RESTRICTED";
  unavailableReason?: string;
  isFreePreview?: boolean;
  isVisible?: boolean;
}

interface PreviewSectionItem {
  title: string;
  lessons: PreviewLessonItem[];
}

interface PlaylistPreviewPayload {
  playlistId: string;
  playlistUrl: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  channelTitle?: string;
  totalItemsReported: number;
  availableCount: number;
  unavailableCount: number;
  alreadyImportedCourse: { id: string; title: string; status: string } | null;
  derivedSections: Array<{ title: string; items: PreviewLessonItem[] }>;
}

export function YouTubePlaylistWizard({
  defaultInstructorName,
  onImported,
  onClose,
}: {
  defaultInstructorName?: string;
  onImported: (courseId: string) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [playlistUrl, setPlaylistUrl] = useState("");
  const [fetching, setFetching] = useState(false);
  const [creating, setCreating] = useState(false);

  const [preview, setPreview] = useState<PlaylistPreviewPayload | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [instructorName, setInstructorName] = useState(defaultInstructorName || "Instructor");
  const [level, setLevel] = useState<"Beginner" | "Intermediate" | "Advanced">("Beginner");
  const [category, setCategory] = useState("Technology");
  const [sections, setSections] = useState<PreviewSectionItem[]>([]);

  async function handleFetchPlaylist(e: React.FormEvent) {
    e.preventDefault();
    if (!playlistUrl.trim()) return;
    setFetching(true);
    try {
      const res = await apiFetch<{ preview: PlaylistPreviewPayload }>(
        "/api/lms/import/youtube-playlist",
        {
          method: "POST",
          body: JSON.stringify({ action: "preview", playlistUrl: playlistUrl.trim() }),
        }
      );
      const p = res.preview;
      setPreview(p);
      setTitle(p.title);
      setDescription(p.description || "");
      setThumbnailUrl(p.thumbnailUrl || "");
      setSections(
        p.derivedSections.map((sec) => ({
          title: sec.title,
          lessons: sec.items.map((item, idx) => ({
            ...item,
            isFreePreview: idx === 0 && item.availabilityStatus === "AVAILABLE",
            isVisible: item.availabilityStatus === "AVAILABLE",
          })),
        }))
      );
      setStep(2);
      toast.success(`Loaded ${p.availableCount} available videos from YouTube playlist!`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to import playlist");
    } finally {
      setFetching(false);
    }
  }

  function moveLesson(sectionIdx: number, lessonIdx: number, dir: -1 | 1) {
    setSections((prev) =>
      prev.map((sec, sIdx) => {
        if (sIdx !== sectionIdx) return sec;
        const nextIdx = lessonIdx + dir;
        if (nextIdx < 0 || nextIdx >= sec.lessons.length) return sec;
        const copy = [...sec.lessons];
        const [moved] = copy.splice(lessonIdx, 1);
        copy.splice(nextIdx, 0, moved);
        return { ...sec, lessons: copy };
      })
    );
  }

  async function handleCreateDraftCourse() {
    if (!preview) return;
    setCreating(true);
    try {
      const res = await apiFetch<{ course: { id: string }; duplicate: boolean }>(
        "/api/lms/import/youtube-playlist",
        {
          method: "POST",
          body: JSON.stringify({
            action: "commit",
            playlistId: preview.playlistId,
            title,
            description: description || `Imported course: ${title}`,
            thumbnailUrl: thumbnailUrl || undefined,
            instructorName: instructorName || "Instructor",
            category,
            level,
            sections: sections.map((sec) => ({
              title: sec.title,
              lessons: sec.lessons.map((l) => ({
                videoId: l.videoId,
                title: l.title,
                description: l.description,
                durationMinutes: l.durationMinutes,
                canonicalUrl: l.canonicalUrl,
                embedUrl: l.embedUrl,
                thumbnailUrl: l.thumbnailUrl,
                availabilityStatus: l.availabilityStatus,
                isFreePreview: Boolean(l.isFreePreview),
                isVisible: l.isVisible !== false,
              })),
            })),
          }),
        }
      );

      if (res.duplicate) {
        toast.success("This playlist was already imported — opened existing draft course.");
      } else {
        toast.success("Draft course created! Review pricing & publish when ready.");
      }
      onImported(res.course.id);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to create draft course");
    } finally {
      setCreating(false);
    }
  }

  return (
    <Card className="rounded-2xl border-rose-500/25 bg-card">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Youtube className="h-5 w-5 text-rose-500" />
            Import Course from YouTube Playlist
          </CardTitle>
          <CardDescription>
            Zero Startify video hosting cost: imports ordered playlist metadata into a Draft course.
          </CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          Close
        </Button>
      </CardHeader>

      <CardContent className="space-y-5">
        {step === 1 && (
          <form onSubmit={handleFetchPlaylist} className="space-y-4">
            <div className="space-y-1.5">
              <Label>YouTube Playlist URL or Watch URL with Playlist ID</Label>
              <Input
                required
                placeholder="https://www.youtube.com/playlist?list=PL..."
                value={playlistUrl}
                onChange={(e) => setPlaylistUrl(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Supports public and unlisted playlists via YouTube Data API v3. Private playlists require connecting YouTube OAuth under Video Connections. Note: Unlisted YouTube videos are not DRM-protected against external link sharing.
              </p>
            </div>
            <Button type="submit" disabled={fetching} className="rounded-xl">
              {fetching ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              Validate &amp; Fetch Playlist
            </Button>
          </form>
        )}

        {step === 2 && preview && (
          <div className="space-y-5">
            {preview.alreadyImportedCourse && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  This playlist was already imported as <strong>{preview.alreadyImportedCourse.title}</strong> ({preview.alreadyImportedCourse.status}). Submitting will safely reuse that course without duplicates.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <Badge variant="secondary">Playlist ID: {preview.playlistId}</Badge>
              <Badge className="bg-emerald-600 text-white">
                {preview.availableCount} available
              </Badge>
              {preview.unavailableCount > 0 && (
                <Badge variant="destructive">
                  {preview.unavailableCount} deleted / private / restricted
                </Badge>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Draft Course Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Instructor Name</Label>
                <Input value={instructorName} onChange={(e) => setInstructorName(e.target.value)} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Course Description</Label>
                <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Thumbnail URL</Label>
                <Input value={thumbnailUrl} onChange={(e) => setThumbnailUrl(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Level</Label>
                  <Select value={level} onValueChange={(v) => setLevel(v as typeof level)}>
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
                  <Input value={category} onChange={(e) => setCategory(e.target.value)} />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {sections.map((sec, sIdx) => (
                <div key={sIdx} className="space-y-2 rounded-xl border border-border p-3.5">
                  <div className="flex items-center gap-2">
                    <Label className="text-xs font-semibold">Section Name:</Label>
                    <Input
                      value={sec.title}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((s, i) => (i === sIdx ? { ...s, title: e.target.value } : s))
                        )
                      }
                      className="h-8 max-w-md text-xs"
                    />
                  </div>
                  <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                    {sec.lessons.map((les, lIdx) => (
                      <div
                        key={`${les.videoId}-${lIdx}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/30 p-2 text-xs"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <span className="w-6 text-center font-mono text-[11px] text-muted-foreground">
                            {lIdx + 1}
                          </span>
                          <Input
                            value={les.title}
                            onChange={(e) =>
                              setSections((prev) =>
                                prev.map((s, i) =>
                                  i !== sIdx
                                    ? s
                                    : {
                                        ...s,
                                        lessons: s.lessons.map((item, j) =>
                                          j === lIdx ? { ...item, title: e.target.value } : item
                                        ),
                                      }
                                )
                              )
                            }
                            className="h-7 flex-1 text-xs"
                          />
                          <Badge
                            variant={les.availabilityStatus === "AVAILABLE" ? "secondary" : "destructive"}
                            className="text-[10px]"
                          >
                            {les.availabilityStatus}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground">{les.durationMinutes}m</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            onClick={() => moveLesson(sIdx, lIdx, -1)}
                            disabled={lIdx === 0}
                            title="Move up"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </Button>
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            onClick={() => moveLesson(sIdx, lIdx, 1)}
                            disabled={lIdx === sec.lessons.length - 1}
                            title="Move down"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant={les.isVisible !== false ? "outline" : "ghost"}
                            onClick={() =>
                              setSections((prev) =>
                                prev.map((s, i) =>
                                  i !== sIdx
                                    ? s
                                    : {
                                        ...s,
                                        lessons: s.lessons.map((item, j) =>
                                          j === lIdx ? { ...item, isVisible: item.isVisible === false } : item
                                        ),
                                      }
                                )
                              )
                            }
                            title="Toggle visibility"
                          >
                            {les.isVisible !== false ? (
                              <Eye className="h-3 w-3" />
                            ) : (
                              <EyeOff className="h-3 w-3 text-muted-foreground" />
                            )}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button
                type="button"
                disabled={creating}
                onClick={handleCreateDraftCourse}
                className="rounded-xl"
              >
                {creating ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                )}
                Create Draft Course (Review Pricing Before Publishing)
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
