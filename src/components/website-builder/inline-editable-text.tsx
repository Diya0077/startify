"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Code,
  Eraser,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Palette,
  Strikethrough,
  Underline,
} from "lucide-react";
import {
  hasRichTextMarkup,
  sanitizeLinkHref,
  sanitizeRichTextHtml,
  toEditableHtml,
} from "@/lib/rich-text";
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
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 [&_p]:my-1 [&_h1]:my-2 [&_h1]:text-2xl [&_h1]:font-extrabold [&_h2]:my-2 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:my-1.5 [&_h3]:text-lg [&_h3]:font-semibold [&_strong]:font-bold [&_b]:font-bold [&_em]:italic [&_i]:italic [&_u]:underline [&_s]:line-through [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em] [&_a]:text-blue-500 [&_a]:underline";

const TEXT_COLORS = ["#0f172a", "#ffffff", "#2563eb", "#7c3aed", "#db2777", "#dc2626", "#059669", "#d97706"];
const HIGHLIGHT_COLORS = ["transparent", "#fef08a", "#bbf7d0", "#bfdbfe", "#fbcfe8", "#fed7aa"];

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
  const [toolbarPos, setToolbarPos] = useState<{ top: number; left: number; visible: boolean }>({
    top: 0,
    left: 0,
    visible: false,
  });
  const [activePopover, setActivePopover] = useState<"color" | "highlight" | "link" | null>(null);
  const [linkInput, setLinkInput] = useState("");
  const savedRangeRef = useRef<Range | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const richEditorRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);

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

  const updateFloatingPosition = useCallback(() => {
    if (!isEditing || !richText || !richEditorRef.current) return;
    const sel = window.getSelection();
    const editorEl = richEditorRef.current;

    let rect: DOMRect | null = null;
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (editorEl.contains(range.commonAncestorContainer)) {
        const rangeRect = range.getBoundingClientRect();
        if (rangeRect.width > 0 || rangeRect.height > 0) {
          rect = rangeRect;
        }
      }
    }

    if (!rect) {
      rect = editorEl.getBoundingClientRect();
    }

    const toolbarWidth = toolbarRef.current?.offsetWidth ?? 520;
    const toolbarHeight = toolbarRef.current?.offsetHeight ?? 44;
    const padding = 10;

    let top = rect.top - toolbarHeight - 10;
    if (top < padding) {
      top = Math.min(window.innerHeight - toolbarHeight - padding, rect.bottom + 10);
    }

    const centerX = rect.left + rect.width / 2 - toolbarWidth / 2;
    const left = Math.max(
      padding,
      Math.min(centerX, window.innerWidth - toolbarWidth - padding)
    );

    setToolbarPos({ top, left, visible: true });
  }, [isEditing, richText]);

  useEffect(() => {
    if (isEditing && !richText && textareaRef.current) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
    if (isEditing && richText && richEditorRef.current) {
      richEditorRef.current.innerHTML = toEditableHtml(value);
      richEditorRef.current.focus();
      requestAnimationFrame(() => updateFloatingPosition());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, richText]);

  useEffect(() => {
    if (!isEditing || !richText) return;
    const handleSelectionChange = () => {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && richEditorRef.current?.contains(sel.anchorNode)) {
        savedRangeRef.current = sel.getRangeAt(0).cloneRange();
      }
      updateFloatingPosition();
    };
    document.addEventListener("selectionchange", handleSelectionChange);
    window.addEventListener("scroll", updateFloatingPosition, true);
    window.addEventListener("resize", updateFloatingPosition);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
      window.removeEventListener("scroll", updateFloatingPosition, true);
      window.removeEventListener("resize", updateFloatingPosition);
    };
  }, [isEditing, richText, updateFloatingPosition]);

  const restoreSelection = () => {
    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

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
    setActivePopover(null);
    setToolbarPos((p) => ({ ...p, visible: false }));
    setIsEditing(false);
    if (html !== value) {
      onChange(html);
    }
  };

  const execCmd = (command: string, commandVal?: string) => {
    if (!richEditorRef.current) return;
    richEditorRef.current.focus();
    restoreSelection();
    document.execCommand(command, false, commandVal);
    requestAnimationFrame(() => updateFloatingPosition());
  };

  const applyInlineStyleSpan = (cssProp: "fontSize" | "color" | "backgroundColor", cssVal: string) => {
    if (!richEditorRef.current) return;
    richEditorRef.current.focus();
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const span = document.createElement("span");
    span.style[cssProp] = cssVal;
    try {
      range.surroundContents(span);
    } catch {
      const frag = range.extractContents();
      span.appendChild(frag);
      range.insertNode(span);
    }
    sel.removeAllRanges();
    const nextRange = document.createRange();
    nextRange.selectNodeContents(span);
    sel.addRange(nextRange);
    savedRangeRef.current = nextRange.cloneRange();
    requestAnimationFrame(() => updateFloatingPosition());
  };

  const toggleInlineCode = () => {
    if (!richEditorRef.current) return;
    richEditorRef.current.focus();
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const code = document.createElement("code");
    try {
      range.surroundContents(code);
    } catch {
      const frag = range.extractContents();
      code.appendChild(frag);
      range.insertNode(code);
    }
    requestAnimationFrame(() => updateFloatingPosition());
  };

  const applyLink = () => {
    const safe = sanitizeLinkHref(linkInput);
    if (safe) {
      execCmd("createLink", safe);
    }
    setLinkInput("");
    setActivePopover(null);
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
          if (
            nextTarget &&
            (containerRef.current?.contains(nextTarget) || toolbarRef.current?.contains(nextTarget))
          ) {
            return;
          }
          commitRichText();
        }}
        className="relative"
      >
        {/* Floating Contextual Google Docs / Notion Toolbar following selection */}
        {toolbarPos.visible && (
          <div
            ref={toolbarRef}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{ top: `${toolbarPos.top}px`, left: `${toolbarPos.left}px` }}
            className="fixed z-[90] flex max-w-[95vw] flex-wrap items-center gap-0.5 rounded-xl border border-border bg-card/95 px-2 py-1.5 text-foreground shadow-2xl backdrop-blur-md"
          >
            {/* Block / Heading Level */}
            <select
              aria-label="Text block style"
              defaultValue="p"
              onMouseDown={(e) => e.stopPropagation()}
              onChange={(e) => execCmd("formatBlock", e.target.value)}
              className="h-7 rounded-lg border border-border/70 bg-background px-1.5 text-[11px] font-medium"
            >
              <option value="p">Paragraph</option>
              <option value="h1">Heading 1</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
            </select>

            {/* Font Size */}
            <select
              aria-label="Font size"
              defaultValue="14px"
              onMouseDown={(e) => e.stopPropagation()}
              onChange={(e) => applyInlineStyleSpan("fontSize", e.target.value)}
              className="h-7 rounded-lg border border-border/70 bg-background px-1.5 text-[11px] font-medium"
            >
              <option value="12px">12px</option>
              <option value="14px">14px</option>
              <option value="16px">16px</option>
              <option value="20px">20px</option>
              <option value="24px">24px</option>
            </select>

            <div className="mx-1 h-4 w-px bg-border" />

            <button
              type="button"
              title="Bold (Ctrl+B)"
              onMouseDown={(e) => {
                e.preventDefault();
                execCmd("bold");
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
                execCmd("italic");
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
                execCmd("underline");
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
            >
              <Underline className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Strikethrough"
              onMouseDown={(e) => {
                e.preventDefault();
                execCmd("strikeThrough");
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
            >
              <Strikethrough className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Inline Code"
              onMouseDown={(e) => {
                e.preventDefault();
                toggleInlineCode();
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
            >
              <Code className="h-3.5 w-3.5" />
            </button>

            <div className="mx-1 h-4 w-px bg-border" />

            {/* Text Color Popover */}
            <div className="relative">
              <button
                type="button"
                title="Text Color"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setActivePopover((p) => (p === "color" ? null : "color"));
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
              >
                <Palette className="h-3.5 w-3.5" />
              </button>
              {activePopover === "color" && (
                <div className="absolute left-0 top-8 z-50 flex gap-1 rounded-lg border border-border bg-card p-1.5 shadow-xl">
                  {TEXT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyInlineStyleSpan("color", hex);
                        setActivePopover(null);
                      }}
                      style={{ backgroundColor: hex }}
                      className="h-5 w-5 rounded-full border border-border"
                      title={hex}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Highlight Color Popover */}
            <div className="relative">
              <button
                type="button"
                title="Highlight Color"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setActivePopover((p) => (p === "highlight" ? null : "highlight"));
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
              >
                <Highlighter className="h-3.5 w-3.5" />
              </button>
              {activePopover === "highlight" && (
                <div className="absolute left-0 top-8 z-50 flex gap-1 rounded-lg border border-border bg-card p-1.5 shadow-xl">
                  {HIGHLIGHT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyInlineStyleSpan("backgroundColor", hex);
                        setActivePopover(null);
                      }}
                      style={{ backgroundColor: hex === "transparent" ? "#f8fafc" : hex }}
                      className="h-5 w-5 rounded border border-border text-[9px]"
                      title={hex === "transparent" ? "None" : hex}
                    >
                      {hex === "transparent" ? "×" : ""}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mx-1 h-4 w-px bg-border" />

            {/* Alignment */}
            <button
              type="button"
              title="Align Left"
              onMouseDown={(e) => {
                e.preventDefault();
                execCmd("justifyLeft");
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Align Center"
              onMouseDown={(e) => {
                e.preventDefault();
                execCmd("justifyCenter");
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Align Right"
              onMouseDown={(e) => {
                e.preventDefault();
                execCmd("justifyRight");
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
            >
              <AlignRight className="h-3.5 w-3.5" />
            </button>

            <div className="mx-1 h-4 w-px bg-border" />

            <button
              type="button"
              title="Bullet List"
              onMouseDown={(e) => {
                e.preventDefault();
                execCmd("insertUnorderedList");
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
                execCmd("insertOrderedList");
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </button>

            {/* Link Popover */}
            <div className="relative">
              <button
                type="button"
                title="Insert Link (Ctrl+K)"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setActivePopover((p) => (p === "link" ? null : "link"));
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
              {activePopover === "link" && (
                <div className="absolute right-0 top-8 z-50 flex items-center gap-1.5 rounded-lg border border-border bg-card p-1.5 shadow-xl">
                  <input
                    type="text"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        applyLink();
                      }
                    }}
                    placeholder="https://example.com"
                    className="h-7 w-44 rounded border border-border bg-background px-2 text-xs outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyLink();
                    }}
                    className="h-7 rounded bg-primary px-2 text-[11px] font-semibold text-primary-foreground"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              title="Clear Formatting"
              onMouseDown={(e) => {
                e.preventDefault();
                execCmd("removeFormat");
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-muted"
            >
              <Eraser className="h-3.5 w-3.5" />
            </button>

            <div className="mx-1 h-4 w-px bg-border" />

            <button
              type="button"
              title="Apply formatting"
              onMouseDown={(e) => {
                e.preventDefault();
                commitRichText();
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground hover:opacity-90"
            >
              <Check className="h-3 w-3" /> Done
            </button>
          </div>
        )}

        <div
          ref={richEditorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onMouseUp={updateFloatingPosition}
          onKeyUp={updateFloatingPosition}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              setToolbarPos((p) => ({ ...p, visible: false }));
              setIsEditing(false);
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
              e.preventDefault();
              execCmd("bold");
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "i") {
              e.preventDefault();
              execCmd("italic");
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "u") {
              e.preventDefault();
              execCmd("underline");
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
              e.preventDefault();
              setActivePopover("link");
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
              e.preventDefault();
              execCmd(e.shiftKey ? "redo" : "undo");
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
      title={richText ? "Click to edit & format text" : "Click to edit text inline"}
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
