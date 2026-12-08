"use client";

import { tokenStore } from "./token";

/**
 * Single fetch layer for both areas.
 * - Sends `Authorization: Bearer <access>`
 * - On 401: single-flight refresh (one shared Promise) then one retry
 * - Still 401: clear tokens + notify the registered unauthorized handler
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
 * Authenticated fetch. Returns `null` when there is no token at all (matches the
 * entry client contract so callers can show the "session ended" message).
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

/** Non-authenticated fetch (login, refresh). */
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

/** Builds a query string, dropping empty values (supports repeatable array params). */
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
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}
