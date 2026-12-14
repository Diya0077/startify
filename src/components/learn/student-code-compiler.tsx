"use client";

import type { ComponentType } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { php } from "@codemirror/lang-php";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import { sql } from "@codemirror/lang-sql";
import { oneDark } from "@codemirror/theme-one-dark";
import { EditorView, keymap } from "@codemirror/view";
import { FaJava } from "react-icons/fa6";
import {
  SiC,
  SiCplusplus,
  SiGo,
  SiJavascript,
  SiMysql,
  SiPhp,
  SiPython,
  SiRust,
  SiSharp,
  SiTypescript,
} from "react-icons/si";
import toast from "react-hot-toast";
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Play,
  RotateCcw,
  Terminal,
  Trash2,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface RuntimeInfo {
  language: string;
  version: string;
  aliases?: string[];
}

interface PresetLanguage {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string; style?: React.CSSProperties }>;
  iconColor: string;
  filename: string;
  starterCode: string;
}

const FEATURED_LANGUAGES: PresetLanguage[] = [
  {
    id: "python",
    label: "Python",
    icon: SiPython,
    iconColor: "#3776AB",
    filename: "main.py",
    starterCode: `# Welcome to Startify Code Lab (Python)
# Powered by ah_code_compiler_sdk

def greet(name: str) -> str:
    return f"Hello, {name}! Happy coding."

print(greet("Startify Student"))
`,
  },
  {
    id: "javascript",
    label: "JavaScript",
    icon: SiJavascript,
    iconColor: "#F7DF1E",
    filename: "index.js",
    starterCode: `// Welcome to Startify Code Lab (JavaScript / Node.js)
// Powered by ah_code_compiler_sdk

const skills = ["HTML", "CSS", "JavaScript"];
console.log("Learning:", skills.join(" -> "));
`,
  },
  {
    id: "typescript",
    label: "TypeScript",
    icon: SiTypescript,
    iconColor: "#3178C6",
    filename: "index.ts",
    starterCode: `// Welcome to Startify Code Lab (TypeScript)
// Powered by ah_code_compiler_sdk

interface Student {
  name: string;
  track: string;
}

const student: Student = { name: "Learner", track: "Technology" };
console.log(\`\${student.name} enrolled in \${student.track}\`);
`,
  },
  {
    id: "java",
    label: "Java",
    icon: FaJava,
    iconColor: "#EA580C",
    filename: "Main.java",
    starterCode: `// Welcome to Startify Code Lab (Java)
// Powered by ah_code_compiler_sdk

public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Java on Startify!");
    }
}
`,
  },
  {
    id: "c",
    label: "C",
    icon: SiC,
    iconColor: "#A8B9CC",
    filename: "main.c",
    starterCode: `// Welcome to Startify Code Lab (C)
#include <stdio.h>

int main(void) {
    printf("Hello from C on Startify!\\n");
    return 0;
}
`,
  },
  {
    id: "c++",
    label: "C++",
    icon: SiCplusplus,
    iconColor: "#00599C",
    filename: "main.cpp",
    starterCode: `// Welcome to Startify Code Lab (C++)
#include <iostream>
using namespace std;

int main() {
    cout << "Hello from C++ on Startify!" << endl;
    return 0;
}
`,
  },
  {
    id: "mysql",
    label: "MySQL",
    icon: SiMysql,
    iconColor: "#4479A1",
    filename: "query.sql",
    starterCode: `-- Welcome to Startify Code Lab (MySQL)
CREATE TABLE courses (
  id INT PRIMARY KEY,
  title VARCHAR(100),
  category VARCHAR(50)
);

INSERT INTO courses VALUES (1, 'CSS Fast Track Series', 'Technology');
SELECT * FROM courses;
`,
  },
  {
    id: "csharp",
    label: "C#",
    icon: SiSharp,
    iconColor: "#68217A",
    filename: "Program.cs",
    starterCode: `// Welcome to Startify Code Lab (C#)
using System;

class Program {
    static void Main() {
        Console.WriteLine("Hello from C# on Startify!");
    }
}
`,
  },
  {
    id: "go",
    label: "Go",
    icon: SiGo,
    iconColor: "#00ADD8",
    filename: "main.go",
    starterCode: `// Welcome to Startify Code Lab (Go)
package main

import "fmt"

func main() {
    fmt.Println("Hello from Go on Startify!")
}
`,
  },
  {
    id: "rust",
    label: "Rust",
    icon: SiRust,
    iconColor: "#EA580C",
    filename: "main.rs",
    starterCode: `// Welcome to Startify Code Lab (Rust)
fn main() {
    println!("Hello from Rust on Startify!");
}
`,
  },
  {
    id: "php",
    label: "PHP",
    icon: SiPhp,
    iconColor: "#777BB4",
    filename: "index.php",
    starterCode: `<?php
// Welcome to Startify Code Lab (PHP)
echo "Hello from PHP on Startify!\\n";
`,
  },
];

function getCodeMirrorLanguageExtension(languageId: string) {
  const key = languageId.toLowerCase();
  if (key === "python" || key === "python3") return python();
  if (key === "javascript" || key === "js" || key === "node") return javascript();
  if (key === "typescript" || key === "ts") return javascript({ typescript: true });
  if (key === "java") return java();
  if (key === "c" || key === "c++" || key === "cpp" || key === "csharp") return cpp();
  if (key === "mysql" || key === "sql" || key === "sqlite3") return sql();
  if (key === "php") return php();
  if (key === "rust" || key === "rs") return rust();
  return javascript();
}

interface ExecResultView {
  success: boolean;
  language: string;
  version?: string;
  stdout: string;
  stderr: string;
  output: string;
  exitCode: number | null;
  error?: string;
  executionMs: number;
}

export function StudentCodeCompiler({
  accent,
  isDark,
}: {
  accent: string;
  isDark: boolean;
}) {
  const [selectedLangId, setSelectedLangId] = useState<string>("python");
  const [codeByLang, setCodeByLang] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const lang of FEATURED_LANGUAGES) {
      initial[lang.id] = lang.starterCode;
    }
    return initial;
  });
  const [stdin, setStdin] = useState("");
  const [runtimes, setRuntimes] = useState<RuntimeInfo[]>([]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ExecResultView | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ runtimes: RuntimeInfo[] }>("/api/learn/compiler")
      .then((res) => {
        if (active && Array.isArray(res.runtimes)) {
          setRuntimes(res.runtimes);
        }
      })
      .catch(() => {
        // Preset languages still work cleanly even if runtime catalog pre-fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

  const activePreset = useMemo(
    () => FEATURED_LANGUAGES.find((l) => l.id === selectedLangId) ?? null,
    [selectedLangId]
  );

  const activeRuntime = useMemo(() => {
    const key = selectedLangId.toLowerCase();
    return (
      runtimes.find(
        (r) =>
          r.language.toLowerCase() === key ||
          r.aliases?.some((a) => a.toLowerCase() === key)
      ) ?? null
    );
  }, [runtimes, selectedLangId]);

  const extraRuntimes = useMemo(() => {
    const featuredIds = new Set(FEATURED_LANGUAGES.map((l) => l.id.toLowerCase()));
    return runtimes.filter((r) => !featuredIds.has(r.language.toLowerCase()));
  }, [runtimes]);

  const currentCode =
    codeByLang[selectedLangId] ??
    `// Write ${selectedLangId} code here\n`;

  const activeLabel = activePreset?.label ?? selectedLangId.toUpperCase();
  const activeFilename = activePreset?.filename ?? `main.${selectedLangId}`;

  const handleSelectLanguage = (langId: string) => {
    setSelectedLangId(langId);
    setCodeByLang((prev) => {
      if (prev[langId] !== undefined) return prev;
      const preset = FEATURED_LANGUAGES.find((l) => l.id === langId);
      return {
        ...prev,
        [langId]: preset?.starterCode ?? `// Start writing ${langId} code...\n`,
      };
    });
  };

  const handleRunCode = useCallback(async () => {
    if (!currentCode.trim()) {
      toast.error("Please write some code before running.");
      return;
    }
    setRunning(true);
    try {
      const res = await apiFetch<{ result: ExecResultView }>("/api/learn/compiler", {
        method: "POST",
        body: JSON.stringify({
          language: selectedLangId,
          version: activeRuntime?.version,
          code: currentCode,
          filename: activeFilename,
          stdin: stdin || undefined,
        }),
      });
      setResult(res.result);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to run code");
    } finally {
      setRunning(false);
    }
  }, [currentCode, selectedLangId, activeRuntime, activeFilename, stdin]);

  const handleResetCode = () => {
    const starter =
      activePreset?.starterCode ?? `// Start writing ${selectedLangId} code...\n`;
    setCodeByLang((prev) => ({ ...prev, [selectedLangId]: starter }));
    setResult(null);
    toast.success(`Reset ${activeLabel} editor`);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopied(true);
      toast.success("Code copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy code");
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([currentCode], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = activeFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const runShortcut = useMemo(
    () =>
      keymap.of([
        {
          key: "Mod-Enter",
          run: () => {
            void handleRunCode();
            return true;
          },
        },
      ]),
    [handleRunCode]
  );

  const extensions = useMemo(
    () => [
      getCodeMirrorLanguageExtension(selectedLangId),
      EditorView.lineWrapping,
      runShortcut,
    ],
    [selectedLangId, runShortcut]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight">Interactive Code Compiler</h2>
            <Badge
              variant="outline"
              className="text-[11px]"
              style={{ borderColor: `${accent}55`, color: accent }}
            >
              Technology Track
            </Badge>
          </div>
          <p className="text-xs opacity-75">
            Write, test, and run Python, Java, C/C++, JavaScript, TypeScript, MySQL, Go, Rust &amp; 30+ languages directly in your portal.
          </p>
        </div>

        <a
          href="https://www.npmjs.com/package/ah_code_compiler_sdk"
          target="_blank"
          rel="noreferrer"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition",
            isDark
              ? "border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          )}
        >
          <span>Powered by</span>
          <strong className="font-mono" style={{ color: accent }}>
            ah_code_compiler_sdk
          </strong>
          <ExternalLink className="h-3 w-3 opacity-70" />
        </a>
      </div>

      {/* Main 3-Pane Compiler Workspace (Language Rail | Code Editor | Output Console) */}
      <div className="grid gap-4 lg:grid-cols-[84px_1.35fr_0.95fr] lg:items-stretch">
        {/* Left Language Icon Rail (Desktop) + Horizontal Bar (Mobile) */}
        <Card
          className={cn(
            "invisible-scroll flex flex-row gap-1.5 overflow-x-auto p-2 lg:max-h-[600px] lg:flex-col lg:overflow-y-auto",
            isDark && "border-slate-800 bg-slate-900"
          )}
        >
          {FEATURED_LANGUAGES.map((lang) => {
            const active = selectedLangId === lang.id;
            const LangIcon = lang.icon;
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => handleSelectLanguage(lang.id)}
                className={cn(
                  "flex min-w-[68px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[10px] font-semibold transition lg:w-full",
                  active
                    ? "text-white shadow-sm"
                    : isDark
                      ? "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700 hover:bg-slate-800"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                )}
                style={
                  active
                    ? { backgroundColor: accent, borderColor: accent }
                    : undefined
                }
              >
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-lg",
                    active
                      ? "bg-white/20 text-white"
                      : isDark
                        ? "bg-slate-900"
                        : "bg-white shadow-2xs"
                  )}
                >
                  <LangIcon
                    className="h-4 w-4"
                    style={{ color: active ? "#ffffff" : lang.iconColor }}
                  />
                </span>
                <span className="truncate">{lang.label}</span>
              </button>
            );
          })}
        </Card>

        {/* Center Code Editor Pane */}
        <Card
          className={cn(
            "flex min-w-0 flex-col overflow-hidden rounded-2xl",
            isDark && "border-slate-800 bg-slate-900"
          )}
        >
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2.5",
              isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50/80"
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Code2 className="h-4 w-4" style={{ color: accent }} />
              <span className="text-xs font-bold">
                Code Editor ({activeLabel})
              </span>
              {activeRuntime?.version && (
                <Badge variant="outline" className="text-[10px]">
                  v{activeRuntime.version}
                </Badge>
              )}
              {extraRuntimes.length > 0 && (
                <Select
                  value={activePreset ? "" : selectedLangId}
                  onValueChange={(val) => {
                    if (val) handleSelectLanguage(val);
                  }}
                >
                  <SelectTrigger
                    aria-label="More programming languages"
                    className={cn(
                      "h-7 min-w-[130px] rounded-lg text-[11px]",
                      isDark && "border-slate-700 bg-slate-900 text-slate-200"
                    )}
                  >
                    <SelectValue>
                      {activePreset ? `+ More (${extraRuntimes.length})` : activeLabel}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent
                    className={cn(
                      isDark && "dark border-slate-800 bg-slate-900 text-slate-100"
                    )}
                  >
                    {extraRuntimes.map((r) => (
                      <SelectItem key={`${r.language}-${r.version}`} value={r.language}>
                        {r.language} ({r.version})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                title="Reset starter code"
                onClick={handleResetCode}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                title="Copy code"
                onClick={() => void handleCopyCode()}
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                title={`Download ${activeFilename}`}
                onClick={handleDownloadCode}
              >
                <Download className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={running}
                onClick={() => void handleRunCode()}
                className="h-8 cursor-pointer rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                {running ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
                )}
                {running ? "Running..." : "Run Code"}
              </Button>
            </div>
          </div>

          <div className="w-full min-w-0 max-w-full flex-1 [&_.cm-content]:min-w-0 [&_.cm-editor]:max-w-full [&_.cm-scroller]:overflow-x-hidden">
            <CodeMirror
              value={currentCode}
              height="430px"
              theme={isDark ? oneDark : "light"}
              extensions={extensions}
              onChange={(val) =>
                setCodeByLang((prev) => ({ ...prev, [selectedLangId]: val }))
              }
              basicSetup={{
                lineNumbers: true,
                highlightActiveLine: true,
                highlightActiveLineGutter: true,
                bracketMatching: true,
                closeBrackets: true,
                autocompletion: true,
              }}
            />
          </div>
        </Card>

        {/* Right Output Console & Input (stdin) Pane */}
        <Card
          className={cn(
            "flex min-w-0 flex-col overflow-hidden rounded-2xl",
            isDark && "border-slate-800 bg-slate-900"
          )}
        >
          <div
            className={cn(
              "flex items-center justify-between border-b px-3.5 py-2.5",
              isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50/80"
            )}
          >
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4" style={{ color: accent }} />
              <span className="text-xs font-bold">Output Console</span>
              {result && (
                <Badge
                  variant={result.success ? "default" : "destructive"}
                  className="text-[10px]"
                >
                  {result.success ? "Success" : "Error"} · {result.executionMs}ms
                </Badge>
              )}
            </div>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => {
                setResult(null);
                setStdin("");
              }}
              className="h-7 text-xs"
            >
              <Trash2 className="mr-1 h-3 w-3" /> Clear
            </Button>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="compiler-stdin"
                className="block text-[11px] font-semibold opacity-75"
              >
                Input (stdin)
              </label>
              <Textarea
                id="compiler-stdin"
                rows={3}
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                placeholder="Optional program input lines (for input(), Scanner, scanf...)"
                className={cn(
                  "font-mono text-xs",
                  isDark && "border-slate-700 bg-slate-950 text-slate-100"
                )}
              />
            </div>

            <div className="flex flex-1 flex-col space-y-1.5">
              <span className="block text-[11px] font-semibold opacity-75">Output:</span>
              <div
                className={cn(
                  "flex-1 overflow-auto rounded-xl border p-3 font-mono text-xs leading-6",
                  isDark
                    ? "border-slate-800 bg-slate-950 text-slate-100"
                    : "border-slate-200 bg-slate-50 text-slate-800"
                )}
                style={{ minHeight: "260px", maxHeight: "340px" }}
              >
                {running ? (
                  <div className="flex items-center gap-2 opacity-75">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Compiling &amp; executing {activeLabel}...
                  </div>
                ) : !result ? (
                  <div
                    className={cn(
                      "space-y-2 rounded-xl border p-3.5 font-sans text-xs",
                      isDark
                        ? "border-blue-500/20 bg-blue-500/10 text-slate-300"
                        : "border-blue-200 bg-blue-50/70 text-slate-700"
                    )}
                  >
                    <p className="font-semibold text-blue-600 dark:text-sky-400">
                      Click &ldquo;Run Code&rdquo; (or press Ctrl+Enter) to see output here
                    </p>
                    <ul className="list-disc space-y-1 pl-4 text-[11px] opacity-85">
                      <li>Provide stdin lines above if your code reads user input.</li>
                      <li>Switch languages anytime from the left language rail.</li>
                      <li>Supports 30+ runtimes powered by ah_code_compiler_sdk.</li>
                    </ul>
                  </div>
                ) : (
                  <div className="space-y-2 whitespace-pre-wrap break-words">
                    {result.stdout ? (
                      <div>{result.stdout}</div>
                    ) : !result.stderr && !result.error ? (
                      <div className="opacity-60">(Program exited with no stdout output)</div>
                    ) : null}
                    {(result.stderr || result.error) && (
                      <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-rose-600 dark:text-rose-400">
                        {result.stderr || result.error}
                      </div>
                    )}
                    {result.exitCode !== null && (
                      <div className="pt-1 text-[10px] opacity-60">
                        Exited with code {result.exitCode} ({result.language} {result.version ?? ""})
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
