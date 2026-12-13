import crypto from "node:crypto";

export interface LogContext {
  requestId?: string;
  endpoint?: string;
  userId?: string;
  businessId?: string;
  durationMs?: number;
  dbDurationMs?: number;
  resultCount?: number;
  errorCode?: string;
  [key: string]: unknown;
}

export function createRequestId(): string {
  return crypto.randomUUID();
}

export function logInfo(message: string, ctx: LogContext = {}): void {
  if (process.env.NODE_ENV === "test") return;
  console.info(
    JSON.stringify({
      level: "info",
      ts: new Date().toISOString(),
      message,
      ...ctx,
    })
  );
}

export function logWarn(message: string, ctx: LogContext = {}): void {
  if (process.env.NODE_ENV === "test") return;
  console.warn(
    JSON.stringify({
      level: "warn",
      ts: new Date().toISOString(),
      message,
      ...ctx,
    })
  );
}

export function logError(message: string, error: unknown, ctx: LogContext = {}): void {
  const safeError =
    error instanceof Error
      ? { name: error.name, message: error.message }
      : { message: String(error) };
  console.error(
    JSON.stringify({
      level: "error",
      ts: new Date().toISOString(),
      message,
      error: safeError,
      ...ctx,
    })
  );
}
