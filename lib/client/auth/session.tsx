"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { tokenStore } from "./token";
import { setUnauthorizedHandler } from "../api/http";
import * as authApi from "../api/auth";
import type { AuthUser } from "../types";

/**
 * Context sesi tunggal untuk seluruh area aplikasi (`loading | loggedOut | loggedIn`).
 */

export type AuthStatus = "loading" | "loggedOut" | "loggedIn";

export interface SessionValue {
  status: AuthStatus;
  user: AuthUser | null;
  error: string | null;
  signingIn: boolean;
  signIn(username: string, password: string): Promise<{ ok: boolean; error?: string; user?: AuthUser }>;
  signOut(): void;
  refreshUser(): Promise<void>;
  setUser(user: AuthUser): void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const signOut = useCallback(() => {
    tokenStore.clear();
    setUserState(null);
    setStatus("loggedOut");
    router.replace("/login");
  }, [router]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      tokenStore.clear();
      setUserState(null);
      setStatus("loggedOut");
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!tokenStore.getAccessToken()) {
        if (!cancelled) setStatus("loggedOut");
        return;
      }
      try {
        const me = await authApi.getMe();
        if (cancelled) return;
        setUserState(me);
        setStatus("loggedIn");
      } catch {
        if (cancelled) return;
        tokenStore.clear();
        setStatus("loggedOut");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (username: string, password: string) => {
    setSigningIn(true);
    setError(null);
    try {
      const tokens = await authApi.login(username, password);
      tokenStore.setTokens(tokens.accessToken, tokens.refreshToken);
      const me = await authApi.getMe();
      setUserState(me);
      setStatus("loggedIn");
      return { ok: true, user: me };
    } catch (err) {
      tokenStore.clear();
      const message = err instanceof Error ? err.message : "Gagal masuk. Coba lagi.";
      setError(message);
      setStatus("loggedOut");
      return { ok: false, error: message };
    } finally {
      setSigningIn(false);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await authApi.getMe();
      setUserState(me);
    } catch {
      /* pertahankan data user sebelumnya bila jaringan bermasalah sementara */
    }
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      status,
      user,
      error,
      signingIn,
      signIn,
      signOut,
      refreshUser,
      setUser: setUserState,
    }),
    [status, user, error, signingIn, signIn, signOut, refreshUser],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}
