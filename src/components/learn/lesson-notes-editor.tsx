"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Bold,
  Check,
  Code,
  Copy,
  Download,
  Eraser,
  Heading2,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Save,
  Trash2,
  Underline,
} from "lucide-react";
import { sanitizeRichTextHtml } from "@/lib/rich-text";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function getLessonNotesStorageKey(courseId: string, lessonId: string): string {
  return `startify:learn:notes:${courseId}:${lessonId}`;
}

export function LessonNotesEditor({
  courseId,
  lessonId,
  lessonTitle,
  accent,
  isDark,
  onNotesChange,
}: {
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  accent: string;
  isDark: boolean;
  onNotesChange?: (hasNotes: boolean) => void;
}) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const storageKey = getLessonNotesStorageKey(courseId, lessonId);
  const [savedLabel, setSavedLabel] = useState<string>("Auto-saved locally");
  const [copied, setCopied] = useState(false);

  // Hydrate saved localStorage notes when switching lessons cleanly
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    let initialHtml = "";
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored) as { html?: string; updatedAt?: string };
        initialHtml = parsed.html ? sanitizeRichTextHtml(parsed.html) : "";
      }
    } catch {
      initialHtml = "";
    }
    el.innerHTML = initialHtml;
    const t = setTimeout(() => {
      onNotesChange?.(Boolean(el.textContent?.trim()));
    }, 0);
    return () => clearTimeout(t);
  }, [storageKey, onNotesChange]);

  function persistCurrentHtml(silent = true) {
    const el = editorRef.current;
    if (!el) return;
    const cleanHtml = sanitizeRichTextHtml(el.innerHTML);
    const hasText = Boolean(el.textContent?.trim());
    try {
      if (hasText && cleanHtml) {
        window.localStorage.setItem(
          storageKey,
          JSON.stringify({
            courseId,
            lessonId,
            lessonTitle,
            html: cleanHtml,
            updatedAt: new Date().toISOString(),
          })
        );
      } else {
        window.localStorage.removeItem(storageKey);
      }
      const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setSavedLabel(hasText ? `Saved locally at ${time}` : "Not started yet");
      onNotesChange?.(hasText);
      if (!silent) toast.success("Lesson notes saved locally");
    } catch {
      if (!silent) toast.error("Could not save notes to local storage");
    }
  }

  function execFormat(command: string, value?: string) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    try {
      document.execCommand(command, false, value);
      persistCurrentHtml(true);
    } catch {
      // ignore unsupported browser command
    }
  }

  function handleClearNotes() {
    if (editorRef.current) {
      editorRef.current.innerHTML = "";
    }
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    setSavedLabel("Cleared");
    onNotesChange?.(false);
    toast.success("Lesson notes cleared");
  }

  async function handleCopyNotes() {
    const text = editorRef.current?.innerText?.trim() || "";
    if (!text) {
      toast.error("Write some notes first");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Notes copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy notes");
    }
  }

  function handleDownloadNotes() {
    const cleanHtml = sanitizeRichTextHtml(editorRef.current?.innerHTML || "");
    if (!editorRef.current?.textContent?.trim()) {
      toast.error("Write some notes first");
      return;
    }
    const safeTitle = lessonTitle.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${lessonTitle} - Notes</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.7;color:#0f172a}</style></head><body><h1>${lessonTitle}</h1>${cleanHtml}</body></html>`;
    const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeTitle || "lesson"}-notes.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3">
      {/* Rich Text Formatting Toolbar */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2",
          isDark ? "border-slate-800 bg-slate-950/70" : "border-slate-200 bg-slate-50/90"
        )}
      >
        <div className="flex flex-wrap items-center gap-1">
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Bold"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("bold");
            }}
          >
            <Bold className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Italic"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("italic");
            }}
          >
            <Italic className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Underline"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("underline");
            }}
          >
            <Underline className="h-3.5 w-3.5" />
          </Button>
          <div className="mx-1 h-4 w-px bg-border" />
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Heading"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("formatBlock", "h2");
            }}
          >
            <Heading2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Bulleted List"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("insertUnorderedList");
            }}
          >
            <List className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Numbered List"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("insertOrderedList");
            }}
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Highlight"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("hiliteColor", isDark ? "#334155" : "#fef08a");
            }}
          >
            <Highlighter className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Inline Code"
            onMouseDown={(e) => {
              e.preventDefault();
              const sel = window.getSelection()?.toString();
              if (sel) {
                execFormat(
                  "insertHTML",
                  `<code style="background-color: rgba(100,116,139,0.2); padding: 1px 5px; border-radius: 4px;">${sel.replace(/</g, "&lt;")}</code>`
                );
              }
            }}
          >
            <Code className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Clear Formatting"
            onMouseDown={(e) => {
              e.preventDefault();
              execFormat("removeFormat");
            }}
          >
            <Eraser className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Copy Notes"
            onClick={() => void handleCopyNotes()}
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Export Notes HTML"
            onClick={handleDownloadNotes}
          >
            <Download className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            title="Clear Notes"
            onClick={handleClearNotes}
          >
            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
          </Button>
        </div>
      </div>

      {/* Rich Text Editable Area */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={() => persistCurrentHtml(true)}
        onBlur={() => persistCurrentHtml(true)}
        data-placeholder={`Write study notes, key formulas, or code snippets for "${lessonTitle}"...`}
        className={cn(
          "min-h-[170px] w-full rounded-xl border p-3.5 text-sm leading-7 outline-none transition focus:ring-2 [&:empty:before]:pointer-events-none [&:empty:before]:text-muted-foreground [&:empty:before]:content-[attr(data-placeholder)] [&_h2]:mb-1 [&_h2]:text-base [&_h2]:font-bold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5",
          isDark
            ? "border-slate-800 bg-slate-950/60 text-slate-100 focus:border-blue-500 focus:ring-blue-500/20"
            : "border-slate-200 bg-white text-slate-800 focus:border-blue-500 focus:ring-blue-500/15"
        )}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className={cn(isDark ? "text-slate-400" : "text-slate-500")}>
          {savedLabel} · Stored privately in your browser for this lesson
        </span>
        <Button
          type="button"
          size="xs"
          variant="outline"
          onClick={() => persistCurrentHtml(false)}
          style={{ borderColor: `${accent}50`, color: accent }}
        >
          <Save className="mr-1 h-3 w-3" /> Save Now
        </Button>
      </div>
    </div>
  );
}
