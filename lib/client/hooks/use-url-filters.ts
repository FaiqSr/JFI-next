"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export type UrlFilterValues = Record<string, string | string[] | undefined | null>;

/**
 * Synchronizes a set of managed filter keys into URL query params via
 * `router.replace(..., { scroll: false })`, while preserving all unmanaged
 * params (such as `tab`, `entity`, `mode`).
 */
export function useUrlFilterSync(values: UrlFilterValues, enabled = true): void {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastSerializedRef = useRef<string | null>(null);

  const entries = Object.entries(values);
  const signature = entries
    .map(([k, v]) => `${k}=${Array.isArray(v) ? v.join(",") : (v ?? "")}`)
    .join("&");

  useEffect(() => {
    if (!enabled) return;

    const current = new URLSearchParams(searchParams.toString());
    const next = new URLSearchParams(searchParams.toString());

    for (const [key, raw] of entries) {
      next.delete(key);
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (item && item.trim() !== "") next.append(key, item);
        }
      } else if (raw !== undefined && raw !== null && raw !== "") {
        next.set(key, raw);
      }
    }

    const currentStr = current.toString();
    const nextStr = next.toString();

    if (nextStr === currentStr || lastSerializedRef.current === `${pathname}?${nextStr}`) {
      return;
    }

    const target = nextStr ? `${pathname}?${nextStr}` : pathname;
    lastSerializedRef.current = target;
    router.replace(target, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, pathname, signature, router]);
}
