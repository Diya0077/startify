"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Bold, Check, Italic, List, ListOrdered, Underline } from "lucide-react";
import { hasRichTextMarkup, sanitizeRichTextHtml, toEditableHtml } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

interface InlineEditableTextProps {
  value: string;
  onChange: (nextValue: string) => void;
  editable?: boolean;
  multiline?: boolean;
  richText?: boolean;
  placeholder?: string;
  className?: string;
  as?: "h1" | "h2" | "h3" | "p" | "span" | "div";
}

const RICH_CONTENT_CLASSES =
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 [&_p]:my-1 [&_strong]:font-bold [&_b]:font-bold [&_em]:italic [&_i]:italic [&_u]:underline";

export function InlineEditableText({
  value,
  onChange,
  editable = false,
  multiline = false,
  richText = false,
  placeholder = "Click to edit...",
  className,
  as: Tag = "p",
}: InlineEditableTextProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const richEditorRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const resizeTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  useLayoutEffect(() => {
    if (isEditing && !richText) {
      resizeTextarea();
    }
  }, [isEditing, draft, richText]);

  useEffect(() => {
    if (isEditing && !richText && textareaRef.current) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
    if (isEditing && richText && richEditorRef.current) {
      richEditorRef.current.innerHTML = toEditableHtml(value);
      richEditorRef.current.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, richText]);

  const renderDisplay = () => {
    const safeHtml = richText && hasRichTextMarkup(value) ? sanitizeRichTextHtml(value) : null;
    if (safeHtml) {
      return (
        <div
          className={cn(RICH_CONTENT_CLASSES, className)}
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />
      );
    }
    return <Tag className={className}>{value || placeholder}</Tag>;
  };

  if (!editable) {
    return renderDisplay();
  }

  const commitTextarea = () => {
    setIsEditing(false);
    if (draft !== value) {
      onChange(draft);
    }
  };

  const commitRichText = () => {
    const html = richEditorRef.current ? sanitizeRichTextHtml(richEditorRef.current.innerHTML) : value;
    setIsEditing(false);
    if (html !== value) {
      onChange(html);
    }
  };

  const execFormat = (command: "bold" | "italic" | "underline" | "insertUnorderedList" | "insertOrderedList") => {
    if (richEditorRef.current) {
      richEditorRef.current.focus();
      document.execCommand(command, false);
    }
  };

  if (isEditing && richText) {
    return (
      <div
        ref={containerRef}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onBlur={(e) => {
          const nextTarget = e.relatedTarget as Node | null;
          if (nextTarget && containerRef.current?.contains(nextTarget)) {
            return;
          }
          commitRichText();
        }}
        className="relative"
      >
        {/* Floating Word-style Rich Text Toolbar */}
        <div className="mb-2 inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-border bg-card px-1.5 py-1 text-foreground shadow-lg">
          <button
            type="button"
            title="Bold (Ctrl+B)"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("bold");
            }}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Italic (Ctrl+I)"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("italic");
            }}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Underline (Ctrl+U)"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("underline");
            }}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
          >
            <Underline className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-4 w-px bg-border" />

          <button
            type="button"
            title="Bullet List"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("insertUnorderedList");
            }}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Numbered List"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("insertOrderedList");
            }}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-4 w-px bg-border" />

          <button
            type="button"
            title="Apply formatting"
            onMouseDown={(e) => {
              e.preventDefault();
              commitRichText();
            }}
            className="inline-flex h-7 items-center gap-1 rounded-lg bg-primary px-2 text-[11px] font-semibold text-primary-foreground hover:opacity-90"
          >
            <Check className="h-3 w-3" /> Done
          </button>
        </div>

        <div
          ref={richEditorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              setIsEditing(false);
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
              e.preventDefault();
              execFormat("bold");
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "i") {
              e.preventDefault();
              execFormat("italic");
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "u") {
              e.preventDefault();
              execFormat("underline");
            }
          }}
          className={cn(
            "min-h-[2.5rem] w-full rounded-md bg-transparent p-1 text-inherit outline-2 outline-dashed outline-blue-500/80 outline-offset-2 focus:outline-blue-500",
            RICH_CONTENT_CLASSES,
            className
          )}
        />
      </div>
    );
  }

  if (isEditing) {
    return (
      <textarea
        ref={textareaRef}
        rows={1}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitTextarea}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setDraft(value);
            setIsEditing(false);
          } else if (e.key === "Enter" && !multiline && !e.shiftKey) {
            e.preventDefault();
            commitTextarea();
          } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            commitTextarea();
          }
        }}
        className={cn(
          "m-0 w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-inherit outline-2 outline-dashed outline-blue-500/80 outline-offset-2 focus:ring-0",
          className
        )}
      />
    );
  }

  const safeHtml = richText && hasRichTextMarkup(value) ? sanitizeRichTextHtml(value) : null;

  if (safeHtml) {
    return (
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          setDraft(value);
          setIsEditing(true);
        }}
        title="Click to edit & format text"
        className={cn(
          "cursor-text rounded-sm transition-all hover:outline-1 hover:outline-dashed hover:outline-blue-400/70 hover:outline-offset-2",
          RICH_CONTENT_CLASSES,
          className
        )}
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  }

  return (
    <Tag
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        setDraft(value);
        setIsEditing(true);
      }}
      title={richText ? "Click to edit & format text (Bold, Italic, Underline, Bullets)" : "Click to edit text inline"}
      className={cn(
        "cursor-text rounded-sm transition-all hover:outline-1 hover:outline-dashed hover:outline-blue-400/70 hover:outline-offset-2",
        !value && "italic opacity-60",
        className
      )}
    >
      {value || placeholder}
    </Tag>
  );
}
