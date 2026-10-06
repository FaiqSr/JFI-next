"use client";

/**
 * Single token store for both areas (replaces the dashboard's `jfi_access_token`
 * and entry's `jfi_entry_access_token`). Access + refresh in localStorage.
 *
 * Security note: HTTP-only cookies would be stronger, but the legacy clients and
 * the verified wire contract require Bearer tokens. This is the documented
 * single-set-key compromise from spek/frontend.md §4.
 */

const ACCESS_KEY = "jfi.access_token";
const REFRESH_KEY = "jfi.refresh_token";

export interface TokenStore {
  getAccessToken(): string | null;
  getRefreshToken(): string | null;
  setTokens(access: string, refresh: string): void;
  setAccessToken(access: string): void;
  clear(): void;
}

export const tokenStore: TokenStore = {
  getAccessToken() {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(ACCESS_KEY);
  },
  getRefreshToken() {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(REFRESH_KEY);
  },
  setTokens(access, refresh) {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(ACCESS_KEY, access);
    window.localStorage.setItem(REFRESH_KEY, refresh);
  },
  setAccessToken(access) {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(ACCESS_KEY, access);
  },
  clear() {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
  },
};
