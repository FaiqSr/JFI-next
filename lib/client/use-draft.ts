"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Draft autosave to localStorage — ported from entry `hooks/useDraft.ts`.
 * Persists only after the first interaction (`dirty` guard) and merges with the
 * initial state on mount so new fields added later are never undefined.
 */
export function useDraft<T extends Record<string, unknown>>(
  key: string,
  initial: T,
): { state: T; update: (patch: Partial<T>) => void; reset: () => void } {
  const dirty = useRef(false);
  const [state, setState] = useState<T>(() => {
    if (typeof window === "undefined") return initial;
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return initial;
      const parsed = JSON.parse(raw) as Partial<T>;
      return { ...initial, ...parsed };
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    if (!dirty.current) return;
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* storage full / disabled */
    }
  }, [key, state]);

  const update = useCallback((patch: Partial<T>) => {
    dirty.current = true;
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const reset = useCallback(() => {
    dirty.current = false;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
    }
    setState(initial);
  }, [key, initial]);

  return { state, update, reset };
}
