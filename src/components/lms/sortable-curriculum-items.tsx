"use client";

import type { ReactNode } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Edit3, FileText, GripVertical, Plus, Trash2, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { VideoProvider } from "@/server/models/lms.model";

export interface CurriculumResourceItem {
  id: string;
  title: string;
  url: string;
  type: "PDF" | "LINK" | "ASSIGNMENT";
}

export interface CurriculumLessonItem {
  id: string;
  sectionId: string;
  title: string;
  description?: string;
  durationMinutes: number;
  isFreePreview: boolean;
  videoUrl?: string;
  videoProvider: VideoProvider;
  videoAvailabilityStatus?: string;
  resources: CurriculumResourceItem[];
}

export interface CurriculumSectionItem {
  id: string;
  title: string;
  order: number;
  lessons: CurriculumLessonItem[];
}

export function SortableLessonRow({
  lesson,
  onEdit,
  onDelete,
}: {
  lesson: CurriculumLessonItem;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: lesson.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/40 px-3 py-2 text-xs"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Reorder lesson ${lesson.title}`}
          className="cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:bg-muted active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
        <Video className="h-3.5 w-3.5 shrink-0 text-primary" />
        <span className="font-medium">{lesson.title}</span>
        <Badge variant="outline" className="text-[10px]">
          {lesson.videoProvider}
        </Badge>
        {lesson.isFreePreview && <Badge variant="secondary">Preview</Badge>}
        {lesson.resources?.length > 0 && (
          <Badge variant="outline" className="gap-1 border-blue-500/30 bg-blue-500/10 text-[10px] text-blue-600 dark:text-blue-400">
            <FileText className="h-2.5 w-2.5" />
            {lesson.resources.length} {lesson.resources.length === 1 ? "Note/File" : "Notes/Files"}
          </Badge>
        )}
        <span className="text-muted-foreground">({lesson.durationMinutes}m)</span>
      </div>
      <div className="flex items-center gap-1">
        <Button type="button" size="sm" variant="ghost" onClick={onEdit} className="h-6 px-2 text-xs">
          Edit
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onDelete}
          className="h-6 px-2 text-destructive"
        >
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}

export function SortableSectionCard({
  section,
  isEditingTitle,
  draftTitle,
  onDraftTitleChange,
  onStartRename,
  onSaveRename,
  onCancelRename,
  onAddLesson,
  onDeleteSection,
  children,
}: {
  section: CurriculumSectionItem;
  isEditingTitle: boolean;
  draftTitle: string;
  onDraftTitleChange: (val: string) => void;
  onStartRename: () => void;
  onSaveRename: () => void;
  onCancelRename: () => void;
  onAddLesson: () => void;
  onDeleteSection: () => void;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Reorder module ${section.title}`}
            className="cursor-grab touch-none rounded p-1 text-muted-foreground hover:bg-muted active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" />
          </button>

          {isEditingTitle ? (
            <div className="flex flex-1 flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => onDraftTitleChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onSaveRename();
                  } else if (e.key === "Escape") {
                    onCancelRename();
                  }
                }}
                className="h-7 min-w-[160px] flex-1 rounded-md border border-input bg-background px-2 text-xs font-semibold"
              />
              <Button type="button" size="sm" onClick={onSaveRename} className="h-7 rounded-lg px-2 text-xs">
                Save
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={onCancelRename}
                className="h-7 rounded-lg px-2 text-xs"
              >
                Cancel
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <h4 className="font-bold">{section.title}</h4>
              <button
                type="button"
                onClick={onStartRename}
                aria-label={`Rename ${section.title}`}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onAddLesson}
            className="h-7 rounded-lg text-xs"
          >
            <Plus className="mr-1 h-3 w-3" />
            Add Lesson
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onDeleteSection}
            className="h-7 rounded-lg text-xs text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {children}
    </div>
  );
}
