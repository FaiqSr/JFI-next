"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getLhp } from "@/lib/client/api";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import { LHP_AREAS } from "@/lib/client/config/areas";
import { useLhpAreaScope } from "@/lib/client/hooks/use-lhp-area-scope";
import { useUrlFilterSync } from "@/lib/client/hooks/use-url-filters";
import type { LhpArea, LhpResponse } from "@/lib/client/types";
import { exportLhpNormalExcel } from "./export-lhp-normal";

function parseLhpArea(raw: string | null): LhpArea | null {
  if (!raw) return null;
  return (LHP_AREAS as readonly string[]).includes(raw) ? (raw as LhpArea) : null;
}

function parseShift(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const n = Number.parseInt(raw, 10);
  return n === 1 || n === 2 || n === 3 ? n : undefined;
}

export function useLhpNormalReport() {
  const { user } = useSession();
  const scope = useLhpAreaScope();
  const urlParams = useSearchParams();

  const initialArea = scope.lockedArea ?? parseLhpArea(urlParams.get("area")) ?? "RING_1";
  const initialDateFrom = urlParams.get("dateFrom") ?? "";
  const initialDateTo = urlParams.get("dateTo") ?? "";
  const initialSearch = urlParams.get("search") ?? "";
  const initialShift = parseShift(urlParams.get("shift"));
  const initialPage = Math.max(1, Number.parseInt(urlParams.get("page") ?? "1", 10) || 1);

  const [area, setArea] = useState<LhpArea>(initialArea);
  const [dateFrom, setDateFrom] = useState(initialDateFrom);
  const [dateTo, setDateTo] = useState(initialDateTo);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [shift, setShift] = useState<number | undefined>(initialShift);
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(50);
  const [data, setData] = useState<LhpResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const invalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const canExport = hasPermission(user, PERM.LHP_READ);

  useEffect(() => {
    if (searchInput === search) return;
    const timer = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  useUrlFilterSync({
    area: scope.lockedArea ? undefined : area !== "RING_1" ? area : undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    search: search || undefined,
    shift: shift !== undefined ? String(shift) : undefined,
    page: page > 1 ? String(page) : undefined,
  });

  const load = useCallback(async () => {
    if (scope.forbidden || invalidRange) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setData(
        await getLhp({
          area,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          search: search || undefined,
          shift,
          page,
          pageSize,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat laporan LHP.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [area, dateFrom, dateTo, search, shift, page, pageSize, scope.forbidden, invalidRange]);

  useEffect(() => {
    if (scope.forbidden) return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, scope.forbidden]);

  async function handleExport() {
    if (invalidRange) return;
    setExporting(true);
    try {
      await exportLhpNormalExcel({ area, dateFrom, dateTo, search, shift });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor laporan LHP.");
    } finally {
      setExporting(false);
    }
  }

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
  }

  function resetAllFilters() {
    setDateFrom("");
    setDateTo("");
    setSearchInput("");
    setSearch("");
    setShift(undefined);
    setPage(1);
  }

  const activeFilterCount =
    (dateFrom || dateTo ? 1 : 0) + (search ? 1 : 0) + (shift !== undefined ? 1 : 0);

  return {
    scope,
    canExport,
    area,
    setArea,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    searchInput,
    setSearchInput,
    search,
    clearSearch,
    shift,
    setShift,
    page,
    setPage,
    pageSize,
    setPageSize,
    invalidRange,
    activeFilterCount,
    resetAllFilters,
    data,
    loading,
    error,
    exporting,
    load,
    handleExport,
  };
}
