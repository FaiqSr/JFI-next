"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getEfficiency } from "@/lib/client/api";
import { getCurrentMonth, getMonthDateRange } from "@/lib/client/format/date";
import { useLhpAreaScope } from "@/lib/client/hooks/use-lhp-area-scope";
import type { EfficiencyResponse, EfficiencyView, LhpArea } from "@/lib/client/types";
import { getEfficiencyColumns } from "./columns";
import { exportEfficiencyExcel } from "./export-efficiency";

/** Mengelola state filter, drill-down harian, pengambilan laporan efisiensi, dan ekspor Excel. */
export function useEfficiencyReport({
  entity,
  recap,
}: {
  entity: "machine" | "operator";
  recap: boolean;
}) {
  const scope = useLhpAreaScope();

  const [area, setArea] = useState<LhpArea>(scope.lockedArea ?? "RING_1");
  const [month, setMonth] = useState(getCurrentMonth());
  const [dateFrom, setDateFrom] = useState(() => getMonthDateRange(getCurrentMonth()).from);
  const [dateTo, setDateTo] = useState(() => getMonthDateRange(getCurrentMonth()).to);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selection, setSelection] = useState<{ entityKey: string; name: string } | null>(null);
  const [detailInput, setDetailInput] = useState("");
  const [detailSearch, setDetailSearch] = useState("");
  const [report, setReport] = useState<EfficiencyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const view: EfficiencyView = selection ? "daily" : recap ? "recap" : "entities";
  const isHours = view === "recap";
  const invalidRange = !dateFrom || !dateTo || dateFrom > dateTo;

  const load = useCallback(async () => {
    if (scope.forbidden) return;
    setLoading(true);
    setError(null);
    try {
      const params: Parameters<typeof getEfficiency>[0] = {
        view,
        entity,
        area,
        page,
        pageSize,
        search: selection ? detailSearch || undefined : search || undefined,
      };
      if (recap || view === "recap") params.month = month;
      else {
        params.dateFrom = dateFrom;
        params.dateTo = dateTo;
      }
      if (selection) params.entityKey = selection.entityKey;
      setReport(await getEfficiency(params));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat laporan efisiensi.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [
    view,
    entity,
    area,
    month,
    dateFrom,
    dateTo,
    search,
    detailSearch,
    page,
    pageSize,
    selection,
    recap,
    scope.forbidden,
  ]);

  useEffect(() => {
    if (scope.forbidden) return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, scope.forbidden]);

  const columns = useMemo(() => getEfficiencyColumns(entity, isHours), [entity, isHours]);

  function handleExport() {
    if (!report) return;
    setExporting(true);
    try {
      exportEfficiencyExcel({
        report,
        columns,
        entity,
        view,
        area,
        isHours,
        hasSelection: Boolean(selection),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor laporan efisiensi.");
    } finally {
      setExporting(false);
    }
  }

  function openDetail(nextSelection: { entityKey: string; name: string }) {
    setSelection(nextSelection);
    setDetailInput("");
    setDetailSearch("");
    setPage(1);
  }

  function closeDetail() {
    setSelection(null);
    setDetailInput("");
    setDetailSearch("");
    setPage(1);
  }

  return {
    scope,
    area,
    setArea,
    month,
    setMonth,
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
    selection,
    detailInput,
    setDetailInput,
    setDetailSearch,
    report,
    loading,
    error,
    exporting,
    view,
    isHours,
    invalidRange,
    columns,
    load,
    handleExport,
    openDetail,
    closeDetail,
  };
}
