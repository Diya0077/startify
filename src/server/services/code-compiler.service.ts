import { CodeCompiler, type Runtime } from "ah_code_compiler_sdk";

const DEFAULT_EXT_MAP: Record<string, string> = {
  python: "main.py",
  python3: "main.py",
  java: "Main.java",
  c: "main.c",
  "c++": "main.cpp",
  cpp: "main.cpp",
  mysql: "query.sql",
  sql: "query.sql",
  sqlite3: "query.sql",
  csharp: "Program.cs",
  javascript: "index.js",
  typescript: "index.ts",
  go: "main.go",
  rust: "main.rs",
  php: "index.php",
  ruby: "main.rb",
  kotlin: "Main.kt",
  swift: "main.swift",
  bash: "script.sh",
};

let cachedRuntimes: { items: Runtime[]; expiresAt: number } | null = null;

export async function getCompilerRuntimes(): Promise<Runtime[]> {
  if (cachedRuntimes && cachedRuntimes.expiresAt > Date.now()) {
    return cachedRuntimes.items;
  }
  const compiler = new CodeCompiler();
  const runtimes = await compiler.getRuntimes();
  cachedRuntimes = {
    items: Array.isArray(runtimes) ? runtimes : [],
    expiresAt: Date.now() + 10 * 60 * 1000,
  };
  return cachedRuntimes.items;
}

export interface CompilerExecutionResult {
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

export async function executeCodeWithSdk(params: {
  language: string;
  version?: string;
  code: string;
  filename?: string;
  stdin?: string;
}): Promise<CompilerExecutionResult> {
  const compiler = new CodeCompiler();
  const langKey = params.language.trim().toLowerCase();
  const defaultName = DEFAULT_EXT_MAP[langKey] || "main.txt";
  const fileName = params.filename?.trim() || defaultName;

  const startedAt = Date.now();
  // ah_code_compiler_sdk logs CLI figlet banners to console.log during execute(); quiet stdout noise in server runtime
  const origLog = console.log;
  console.log = () => {};
  try {
    const res = await compiler.execute({
      language: langKey,
      ...(params.version?.trim() ? { version: params.version.trim() } : {}),
      files: [{ name: fileName, content: params.code }],
      ...(params.stdin ? { stdin: params.stdin } : {}),
    });

    const executionMs = Date.now() - startedAt;

    if (res.success === false) {
      const rawRun = (res.raw as { run?: { stdout?: string; stderr?: string; output?: string; code?: number } } | undefined)?.run;
      return {
        success: false,
        language: langKey,
        version: params.version,
        stdout: rawRun?.stdout ?? "",
        stderr: rawRun?.stderr || res.error || "Execution failed",
        output: rawRun?.output || res.error || "",
        exitCode: typeof rawRun?.code === "number" ? rawRun.code : 1,
        error: res.error || "Execution failed",
        executionMs,
      };
    }

    const stdout = res.run?.stdout ?? res.output ?? "";
    const stderr = res.run?.stderr ?? "";
    const exitCode = typeof res.run?.code === "number" ? res.run.code : 0;

    return {
      success: exitCode === 0 && !stderr.trim(),
      language: res.language || langKey,
      version: res.version || params.version,
      stdout,
      stderr,
      output: res.run?.output ?? stdout ?? "",
      exitCode,
      executionMs,
    };
  } finally {
    console.log = origLog;
  }
}
