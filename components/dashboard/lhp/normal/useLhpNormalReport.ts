"use client";

import { useCallback, useEffect, useState } from "react";
import { getLhp } from "@/lib/client/api";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import { useLhpAreaScope } from "@/lib/client/hooks/use-lhp-area-scope";
import type { LhpArea, LhpResponse } from "@/lib/client/types";
import { exportLhpNormalExcel } from "./export-lhp-normal";

/** Mengelola state filter, fetch paginasi, dan ekspor Excel untuk laporan LHP Normal. */
export function useLhpNormalReport() {
  const { user } = useSession();
  const scope = useLhpAreaScope();

  const [area, setArea] = useState<LhpArea>(scope.lockedArea ?? "RING_1");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [data, setData] = useState<LhpResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const invalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const canExport = hasPermission(user, PERM.LHP_READ);

  const load = useCallback(async () => {
    if (scope.forbidden) return;
    setLoading(true);
    setError(null);
    try {
      setData(
        await getLhp({
          area,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          search: search || undefined,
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
  }, [area, dateFrom, dateTo, search, page, pageSize, scope.forbidden]);

  useEffect(() => {
    if (scope.forbidden) return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, scope.forbidden]);

  async function handleExport() {
    setExporting(true);
    try {
      await exportLhpNormalExcel({ area, dateFrom, dateTo, search });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor laporan LHP.");
    } finally {
      setExporting(false);
    }
  }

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
    setSearch,
    page,
    setPage,
    pageSize,
    setPageSize,
    invalidRange,
    data,
    loading,
    error,
    exporting,
    load,
    handleExport,
  };
}
