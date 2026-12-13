export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const json = (await res.json().catch(() => null)) as
    | { ok: true; data: T }
    | { ok: false; error?: { code?: string; message?: string; details?: unknown } }
    | null;

  if (!res.ok || !json || !json.ok) {
    const code = json && !json.ok ? json.error?.code || "REQUEST_FAILED" : "REQUEST_FAILED";
    const message =
      json && !json.ok && json.error?.message
        ? json.error.message
        : `Request failed (${res.status})`;
    const details = json && !json.ok ? json.error?.details : undefined;
    throw new ApiClientError(code, message, res.status, details);
  }

  return json.data;
}
