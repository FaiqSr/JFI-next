"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getOee } from "@/lib/client/api";
import { AREA_LABELS } from "@/lib/client/config/areas";
import { getCurrentMonth, getCurrentYear, getMonthDateRange } from "@/lib/client/format/date";
import { useLhpAreaScope } from "@/lib/client/hooks/use-lhp-area-scope";
import type { LhpAreaSelection, OeeAverage, OeeResponse, OeeRow } from "@/lib/client/types";
import { exportOeeExcel } from "./export-oee";

export type OeePeriodMode = "month" | "range";

/** Mengelola state filter, fetch laporan OEE, pencarian mesin, paginasi, rata-rata, dan ekspor Excel. */
export function useOeeReport() {
  const scope = useLhpAreaScope();

  const [area, setArea] = useState<LhpAreaSelection>(
    scope.lockedArea ?? (scope.canSeeAll ? "ALL" : "RING_1"),
  );
  const [mode, setMode] = useState<OeePeriodMode>("month");
  const [month, setMonth] = useState(getCurrentMonth());
  const [year, setYear] = useState(getCurrentYear());
  const [fromMonth, setFromMonth] = useState(getCurrentMonth());
  const [toMonth, setToMonth] = useState(getCurrentMonth());
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [report, setReport] = useState<OeeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const areaLabel = area === "ALL" ? "Semua Area" : AREA_LABELS[area];

  const dateRange = useMemo(() => {
    if (mode === "month") return getMonthDateRange(month);
    if (fromMonth && toMonth) {
      return {
        from: getMonthDateRange(fromMonth).from,
        to: getMonthDateRange(toMonth).to,
      };
    }
    return { from: "", to: "" };
  }, [mode, month, fromMonth, toMonth]);

  const invalidRange = Boolean(dateRange.from && dateRange.to && dateRange.from > dateRange.to);
  const invalidForm = mode === "month" ? !month : invalidRange;

  const load = useCallback(async () => {
    if (scope.forbidden || !dateRange.from || !dateRange.to) return;
    setLoading(true);
    setError(null);
    try {
      setReport(await getOee({ area, dateFrom: dateRange.from, dateTo: dateRange.to }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat laporan OEE.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [area, dateRange, scope.forbidden]);

  useEffect(() => {
    if (scope.forbidden) return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, scope.forbidden]);

  const filteredRows = useMemo(() => {
    const data = report?.data ?? [];
    const keyword = search.trim().toLowerCase();
    if (!keyword) return data;
    return data.filter((row) => row.machine.toLowerCase().includes(keyword));
  }, [report, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const average = useMemo<OeeAverage | null>(() => {
    const data = report?.data ?? [];
    if (data.length === 0) return null;
    const meanOf = (key: keyof OeeRow) =>
      data.reduce((sum, row) => sum + (row[key] as number), 0) / data.length;
    return {
      a: meanOf("a"),
      b: meanOf("b"),
      c: meanOf("c"),
      d: meanOf("d"),
      e: meanOf("e"),
      f: meanOf("f"),
      totalStop: meanOf("totalStop"),
      workMinutes: meanOf("workMinutes"),
      loadingTime: meanOf("loadingTime"),
      operatingTime: meanOf("operatingTime"),
      standardCycleTime: data[0].standardCycleTime,
      qtyProceed: meanOf("qtyProceed"),
      reject: meanOf("reject"),
      rework: meanOf("rework"),
      totalScrap: meanOf("totalScrap"),
      productivity: meanOf("productivity"),
      availability: meanOf("availability"),
      performance: meanOf("performance"),
      quality: meanOf("quality"),
      oee: meanOf("oee"),
      alert: false,
      machineCount: data.length,
    };
  }, [report]);

  function handleExport() {
    if (!report) return;
    setExporting(true);
    try {
      exportOeeExcel({
        report,
        average,
        area,
        dateFrom: dateRange.from,
        dateTo: dateRange.to,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor laporan OEE.");
    } finally {
      setExporting(false);
    }
  }

  return {
    scope,
    area,
    setArea,
    areaLabel,
    mode,
    setMode,
    month,
    setMonth,
    year,
    setYear,
    fromMonth,
    setFromMonth,
    toMonth,
    setToMonth,
    search,
    setSearch,
    page: currentPage,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    dateRange,
    invalidForm,
    report,
    rows: filteredRows,
    pageRows,
    average,
    loading,
    error,
    exporting,
    load,
    handleExport,
  };
}
