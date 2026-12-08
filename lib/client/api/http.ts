"use client";

import { tokenStore } from "../auth/token";

/**
 * Lapisan fetch tunggal untuk area dashboard maupun entry:
 * - Menyisipkan header `Authorization: Bearer <access>`
 * - Saat 401: melakukan refresh single-flight (satu Promise bersama) lalu mengulang sekali
 * - Jika masih 401: membersihkan token dan memanggil handler unauthorized
 */

let inFlightRefresh: Promise<string | null> | null = null;
let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

async function refreshOnce(): Promise<string | null> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    const refreshToken = tokenStore.getRefreshToken();
    if (!refreshToken) return null;
    try {
      const res = await fetch("/api/auth/user/now/refresh", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { data?: { accessToken?: string } };
      const access = body?.data?.accessToken;
      if (!access) return null;
      tokenStore.setAccessToken(access);
      return access;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

function endSession(): void {
  tokenStore.clear();
  onUnauthorized?.();
}

/**
 * Fetch terautentikasi. Mengembalikan `null` jika tidak ada token sama sekali
 * agar pemanggil bisa menampilkan pesan sesi berakhir.
 */
export async function authedFetch(input: string, init: RequestInit = {}): Promise<Response | null> {
  const token = tokenStore.getAccessToken();
  if (!token) return null;

  const send = (bearer: string) =>
    fetch(input, {
      ...init,
      headers: { ...(init.headers ?? {}), Authorization: `Bearer ${bearer}` },
    });

  let res = await send(token);
  if (res.status !== 401) return res;

  const refreshed = await refreshOnce();
  if (!refreshed) {
    endSession();
    return res;
  }

  res = await send(refreshed);
  if (res.status === 401) {
    endSession();
  }
  return res;
}

/** Fetch tanpa autentikasi (login, refresh token). */
export async function publicFetch(input: string, init: RequestInit = {}): Promise<Response> {
  return fetch(input, {
    ...init,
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

/** Menyusun query string sambil membuang nilai kosong (mendukung parameter array). */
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

/** Helper GET untuk endpoint CS ber-envelope flat (tanpa wrapper `status`). */
export async function getFlat<T>(path: string): Promise<T> {
  const res = await authedFetch(path);
  if (!res) throw new ApiError(401, "Sesi berakhir. Silakan masuk kembali.");
  const body = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!res.ok) {
    throw new ApiError(res.status, body?.message ?? `Gagal (HTTP ${res.status})`);
  }
  return body as T;
}

/**
 * Helper mutasi terpadu (`POST`, `PUT`, `DELETE`) untuk seluruh endpoint CS
 * sehingga penanganan koneksi, 401/403, dan validasi field Zod konsisten.
 */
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
