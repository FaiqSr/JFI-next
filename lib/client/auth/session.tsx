"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { setUnauthorizedHandler } from "../api/http";
import * as authApi from "../api/auth";
import type { AuthUser } from "../types";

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

export function SessionProvider({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  initialUser?: AuthUser | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<AuthStatus>(initialUser ? "loggedIn" : "loading");
  const [user, setUserState] = useState<AuthUser | null>(initialUser ?? null);
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const setUser = useCallback((nextUser: AuthUser) => {
    setUserState(nextUser);
    setStatus("loggedIn");
  }, []);

  const signOut = useCallback(() => {
    setUserState(null);
    setStatus("loggedOut");
    void authApi.logout().finally(() => {
      router.replace("/login");
      router.refresh();
    });
  }, [router]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUserState(null);
      setStatus("loggedOut");
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (initialUser !== undefined) return;
    let cancelled = false;
    (async () => {
      try {
        const me = await authApi.getMe();
        if (cancelled) return;
        setUserState(me);
        setStatus("loggedIn");
      } catch {
        if (cancelled) return;
        setUserState(null);
        setStatus("loggedOut");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialUser]);

  const signIn = useCallback(async (username: string, password: string) => {
    setSigningIn(true);
    setError(null);
    try {
      await authApi.login(username, password);
      const me = await authApi.getMe();
      setUserState(me);
      setStatus("loggedIn");
      return { ok: true, user: me };
    } catch (err) {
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
      setStatus("loggedIn");
    } catch {
      return;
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
      setUser,
    }),
    [status, user, error, signingIn, signIn, signOut, refreshUser, setUser],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}
