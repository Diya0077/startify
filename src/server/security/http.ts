import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { createRequestId, logError } from "@/server/security/logger";

export class AppError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(code: string, message: string, status: number = 400, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function ok<T>(data: T, status: number = 200, requestId?: string): NextResponse {
  const id = requestId ?? createRequestId();
  return NextResponse.json(
    { ok: true, data },
    {
      status,
      headers: {
        "x-request-id": id,
        "Cache-Control": "no-store",
      },
    }
  );
}

export function fail(
  code: string,
  message: string,
  status: number = 400,
  details?: unknown,
  requestId?: string
): NextResponse {
  const id = requestId ?? createRequestId();
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    {
      status,
      headers: {
        "x-request-id": id,
        "Cache-Control": "no-store",
      },
    }
  );
}

export function handleApiError(error: unknown, endpoint: string, requestId?: string): NextResponse {
  const id = requestId ?? createRequestId();

  if (error instanceof AppError) {
    return fail(error.code, error.message, error.status, error.details, id);
  }

  if (error instanceof ZodError) {
    return fail(
      "VALIDATION_ERROR",
      "Invalid request data.",
      400,
      error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      id
    );
  }

  // Handle MongoDB duplicate key safely without leaking raw internals
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  ) {
    return fail("CONFLICT", "A record with that unique value already exists.", 409, undefined, id);
  }

  logError("Unhandled API error", error, { endpoint, requestId: id });
  return fail("INTERNAL_ERROR", "An unexpected error occurred. Please try again.", 500, undefined, id);
}

export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }
  const origin = request.headers.get("origin");
  if (!origin) return;

  const host = request.headers.get("host");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  try {
    const originHost = new URL(origin).host;
    const allowedHosts = new Set<string>();
    if (host) allowedHosts.add(host);
    if (appUrl) allowedHosts.add(new URL(appUrl).host);
    if (allowedHosts.size > 0 && !allowedHosts.has(originHost)) {
      throw new AppError("CSRF_FORBIDDEN", "Cross-origin state-changing request blocked.", 403);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError("CSRF_FORBIDDEN", "Invalid request origin.", 403);
  }
}
