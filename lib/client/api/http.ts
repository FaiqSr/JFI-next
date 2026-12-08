"use client";

let inFlightRefresh: Promise<boolean> | null = null;
let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

async function refreshOnce(): Promise<boolean> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    try {
      const res = await fetch("/api/auth/user/now/refresh", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

function endSession(): void {
  onUnauthorized?.();
}

export async function authedFetch(input: string, init: RequestInit = {}): Promise<Response | null> {
  const send = () =>
    fetch(input, {
      ...init,
      credentials: "same-origin",
    });

  let res = await send();
  if (res.status !== 401) return res;

  const refreshed = await refreshOnce();
  if (!refreshed) {
    endSession();
    return null;
  }

  res = await send();
  if (res.status === 401) {
    endSession();
    return null;
  }
  return res;
}

export async function publicFetch(input: string, init: RequestInit = {}): Promise<Response> {
  return fetch(input, {
    ...init,
    credentials: "same-origin",
    headers: { "content-type": "application/json", ...(init.headers ?? {}) },
  });
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export type QueryValue = string | number | boolean | null | undefined;

export function buildQuery(params: Record<string, QueryValue | QueryValue[]>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item === null || item === undefined || item === "") continue;
        search.append(key, String(item));
      }
      continue;
    }
    if (value === null || value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const queryString = search.toString();
  return queryString ? `?${queryString}` : "";
}

export interface PostResult {
  ok: true;
  message: string;
}

export interface PostFailure {
  ok: false;
  error: string;
  details?: string;
  unauthorized?: boolean;
}

export type PostOutcome = PostResult | PostFailure;

export async function getFlat<T>(path: string): Promise<T> {
  const res = await authedFetch(path);
  if (!res) throw new ApiError(401, "Sesi berakhir. Silakan masuk kembali.");
  const body = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!res.ok) {
    throw new ApiError(res.status, body?.message ?? `Gagal (HTTP ${res.status})`);
  }
  return body as T;
}

export async function mutateJson(
  path: string,
  method: "POST" | "PUT" | "DELETE",
  payload?: unknown,
  options?: { defaultSuccess?: string; defaultError?: string; forbiddenMessage?: string },
): Promise<PostOutcome> {
  let res: Response | null;
  try {
    const init: RequestInit = { method };
    if (payload !== undefined) {
      init.headers = { "content-type": "application/json" };
      init.body = JSON.stringify(payload);
    }
    res = await authedFetch(path, init);
  } catch {
    return { ok: false, error: "Tidak dapat terhubung ke server. Cek koneksi." };
  }

  if (!res) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali.", unauthorized: true };
  }

  const body = (await res.json().catch(() => null)) as {
    message?: string;
    errors?: { field?: string; message?: string }[];
  } | null;

  if (res.status === 401) {
    return { ok: false, error: body?.message ?? "Sesi berakhir. Silakan masuk kembali.", unauthorized: true };
  }
  if (res.status === 403 && options?.forbiddenMessage) {
    return { ok: false, error: body?.message ?? options.forbiddenMessage };
  }
  if (res.ok) {
    return { ok: true, message: body?.message ?? options?.defaultSuccess ?? "Berhasil disimpan" };
  }
  if (res.status === 400 && Array.isArray(body?.errors)) {
    return {
      ok: false,
      error: body?.message ?? "Validasi gagal",
      details: body.errors
        .map((issue) => issue.message ?? "")
        .filter(Boolean)
        .join("; "),
    };
  }
  return {
    ok: false,
    error: body?.message ?? `${options?.defaultError ?? "Gagal"} (HTTP ${res.status})`,
  };
}
