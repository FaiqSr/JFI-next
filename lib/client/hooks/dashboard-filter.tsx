"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

export type ModuleCountKey = "ring1" | "ring2" | "ring3" | "djg" | "se" | "gnm";

export interface DashboardFilterValue {

  dateFrom: string;
  dateTo: string;

  label: string;

  moduleCounts: Record<string, number> | null;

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

export function useDashboardFilter(): DashboardFilterValue | null {
  return useContext(DashboardFilterContext);
}
