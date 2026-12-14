"use client";

import CodeMirror from "@uiw/react-codemirror";
import { html } from "@codemirror/lang-html";
import { oneDark } from "@codemirror/theme-one-dark";
import { EditorView } from "@codemirror/view";
import { useTheme } from "next-themes";

export function HtmlCodeEditor({
  value,
  onChange,
  readOnly = false,
  height = "300px",
  placeholder,
}: {
  value: string;
  onChange?: (val: string) => void;
  readOnly?: boolean;
  height?: string;
  placeholder?: string;
}) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <div className="w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-card text-xs shadow-2xs [&_.cm-content]:min-w-0 [&_.cm-editor]:max-w-full [&_.cm-scroller]:overflow-x-hidden">
      <CodeMirror
        value={value}
        height={height}
        theme={isDark ? oneDark : "light"}
        extensions={[html(), EditorView.lineWrapping]}
        editable={!readOnly}
        readOnly={readOnly}
        placeholder={placeholder}
        onChange={(val) => onChange?.(val)}
        basicSetup={{
          lineNumbers: true,
          highlightActiveLineGutter: !readOnly,
          highlightActiveLine: !readOnly,
          foldGutter: true,
          bracketMatching: true,
          closeBrackets: true,
          autocompletion: !readOnly,
        }}
      />
    </div>
  );
}
