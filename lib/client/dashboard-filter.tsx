"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

/**
 * Shared dashboard period filter + per-area record counts.
 *
 * The period controls live in the overview page (`app/dashboard/page.tsx`) while
 * the sidebar (rendered by `app/dashboard/layout.tsx`) needs the same numbers to
 * show a count badge next to each production submenu. This context is the single
 * bridge between them: the overview pushes the applied range and the
 * `moduleCounts` it already fetched from `/api/cs/produksi/dashboard/stats`, and
 * the sidebar only reads them — no extra request is issued here.
 */

export type ModuleCountKey = "ring1" | "ring2" | "ring3" | "djg" | "se" | "gnm";

export interface DashboardFilterValue {
  /** Applied `YYYY-MM-DD` range (empty string = no bound). */
  dateFrom: string;
  dateTo: string;
  /** Human label for the active period, e.g. "30 Hari Terakhir". */
  label: string;
  /** Per-area submitted record counts, keyed by module key. */
  moduleCounts: Record<string, number> | null;
  /** True while the overview is (re)fetching; lets the badge render dimmed. */
  loading: boolean;
  setFilter: (filter: { dateFrom: string; dateTo: string; label: string }) => void;
  setModuleCounts: (counts: Record<string, number> | null) => void;
  setLoading: (loading: boolean) => void;
}

const DashboardFilterContext = createContext<DashboardFilterValue | null>(null);

const EMPTY_FILTER = { dateFrom: "", dateTo: "", label: "Semua periode" };

export function DashboardFilterProvider({ children }: { children: React.ReactNode }) {
  const [filter, setFilterState] = useState(EMPTY_FILTER);
  const [moduleCounts, setModuleCounts] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(false);

  const setFilter = useCallback(
    (next: { dateFrom: string; dateTo: string; label: string }) => {
      setFilterState(next);
    },
    [],
  );

  const value = useMemo<DashboardFilterValue>(
    () => ({
      dateFrom: filter.dateFrom,
      dateTo: filter.dateTo,
      label: filter.label,
      moduleCounts,
      loading,
      setFilter,
      setModuleCounts,
      setLoading,
    }),
    [filter, moduleCounts, loading, setFilter],
  );

  return (
    <DashboardFilterContext.Provider value={value}>{children}</DashboardFilterContext.Provider>
  );
}

/** Reads the dashboard filter bridge; null outside the dashboard shell. */
export function useDashboardFilter(): DashboardFilterValue | null {
  return useContext(DashboardFilterContext);
}
