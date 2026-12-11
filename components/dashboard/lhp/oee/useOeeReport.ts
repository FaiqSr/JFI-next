"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getOee, getOeeHistory } from "@/lib/client/api";
import { AREA_LABELS, LHP_AREAS } from "@/lib/client/config/areas";
import { getCurrentMonth, getCurrentYear, getMonthDateRange } from "@/lib/client/format/date";
import { useLhpAreaScope } from "@/lib/client/hooks/use-lhp-area-scope";
import { useUrlFilterSync } from "@/lib/client/hooks/use-url-filters";
import type {
  LhpAreaSelection,
  OeeAverage,
  OeeHistoryResponse,
  OeeResponse,
  OeeRow,
} from "@/lib/client/types";
import { exportOeeExcel } from "./export-oee";

export type OeePeriodMode = "month" | "range";
export type OeeTargetStatus = "all" | "below" | "on-target";

const MONTH_RE = /^\d{4}-\d{2}$/;

function parseArea(raw: string | null, canSeeAll: boolean): LhpAreaSelection | null {
  if (!raw) return null;
  if (raw === "ALL" && canSeeAll) return "ALL";
  return (LHP_AREAS as readonly string[]).includes(raw) ? (raw as LhpAreaSelection) : null;
}

function parseMonthParam(raw: string | null, fallback: string): string {
  return raw && MONTH_RE.test(raw) ? raw : fallback;
}

function parseStatusParam(raw: string | null): OeeTargetStatus {
  return raw === "below" || raw === "on-target" ? raw : "all";
}

export function useOeeReport() {
  const scope = useLhpAreaScope();
  const urlParams = useSearchParams();
  const currentMonth = getCurrentMonth();
  const defaultArea: LhpAreaSelection = scope.lockedArea ?? (scope.canSeeAll ? "ALL" : "RING_1");

  const initialArea = scope.lockedArea ?? parseArea(urlParams.get("area"), scope.canSeeAll) ?? defaultArea;
  const initialMode: OeePeriodMode = urlParams.get("periodMode") === "range" ? "range" : "month";
  const initialMonth = parseMonthParam(urlParams.get("month"), currentMonth);
  const initialFromMonth = parseMonthParam(urlParams.get("fromMonth"), currentMonth);
  const initialToMonth = parseMonthParam(urlParams.get("toMonth"), currentMonth);
  const initialSearch = urlParams.get("search") ?? "";
  const initialStatus = parseStatusParam(urlParams.get("oeeStatus"));

  const [area, setArea] = useState<LhpAreaSelection>(initialArea);
  const [mode, setMode] = useState<OeePeriodMode>(initialMode);
  const [month, setMonth] = useState(initialMonth);
  const [fromMonth, setFromMonth] = useState(initialFromMonth);
  const [toMonth, setToMonth] = useState(initialToMonth);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [targetStatus, setTargetStatus] = useState<OeeTargetStatus>(initialStatus);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [report, setReport] = useState<OeeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [history, setHistory] = useState<OeeHistoryResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);

  const areaLabel = area === "ALL" ? "Semua Area" : AREA_LABELS[area];

  useEffect(() => {
    if (searchInput === search) return;
    const timer = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  useUrlFilterSync({
    area: scope.lockedArea ? undefined : area !== defaultArea ? area : undefined,
    periodMode: mode === "range" ? "range" : undefined,
    month: mode === "month" && month !== currentMonth ? month : undefined,
    fromMonth: mode === "range" ? fromMonth : undefined,
    toMonth: mode === "range" ? toMonth : undefined,
    search: search || undefined,
    oeeStatus: targetStatus !== "all" ? targetStatus : undefined,
  });

  const dateRange = useMemo(() => {
    if (mode === "month") return month ? getMonthDateRange(month) : { from: "", to: "" };
    if (fromMonth && toMonth) {
      return {
        from: getMonthDateRange(fromMonth).from,
        to: getMonthDateRange(toMonth).to,
      };
    }
    return { from: "", to: "" };
  }, [mode, month, fromMonth, toMonth]);

  const historyYear = useMemo(() => {
    const source = mode === "month" ? month : toMonth || fromMonth;
    const match = source?.match(/^(\d{4})-/);
    return match ? match[1] : getCurrentYear();
  }, [mode, month, fromMonth, toMonth]);

  const activeMonth = mode === "month" ? month : null;

  const invalidRange = Boolean(dateRange.from && dateRange.to && dateRange.from > dateRange.to);
  const invalidForm = mode === "month" ? !month : !fromMonth || !toMonth || invalidRange;

  const load = useCallback(async () => {
    if (scope.forbidden || invalidForm || !dateRange.from || !dateRange.to) {
      setLoading(false);
      return;
    }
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
  }, [area, dateRange, invalidForm, scope.forbidden]);

  const loadHistory = useCallback(async () => {
    if (scope.forbidden || !historyYear) return;
    setHistoryLoading(true);
    try {
      setHistory(
        await getOeeHistory({
          area,
          year: historyYear,
          search: search.trim() || undefined,
        }),
      );
    } catch {
      setHistory(null);
    } finally {
      setHistoryLoading(false);
    }
  }, [area, historyYear, search, scope.forbidden]);

  useEffect(() => {
    if (scope.forbidden) return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, scope.forbidden]);

  useEffect(() => {
    if (scope.forbidden) return;
    const timer = window.setTimeout(() => void loadHistory(), 0);
    return () => window.clearTimeout(timer);
  }, [loadHistory, scope.forbidden]);

  const reloadAll = useCallback(async () => {
    await Promise.all([load(), loadHistory()]);
  }, [load, loadHistory]);

  const selectHistoryMonth = useCallback((ym: string) => {
    setMode("month");
    setMonth(ym);
    setPage(1);
  }, []);

  const searchFilteredRows = useMemo(() => {
    const data = report?.data ?? [];
    const keyword = search.trim().toLowerCase();
    if (!keyword) return data;
    return data.filter((row) => row.machine.toLowerCase().includes(keyword));
  }, [report, search]);

  const statusCounts = useMemo(() => {
    let below = 0;
    let onTarget = 0;
    for (const row of searchFilteredRows) {
      if (row.alert) below += 1;
      else onTarget += 1;
    }
    return {
      all: searchFilteredRows.length,
      below,
      onTarget,
    };
  }, [searchFilteredRows]);

  const filteredRows = useMemo(() => {
    if (targetStatus === "below") return searchFilteredRows.filter((row) => row.alert);
    if (targetStatus === "on-target") return searchFilteredRows.filter((row) => !row.alert);
    return searchFilteredRows;
  }, [searchFilteredRows, targetStatus]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const average = useMemo<OeeAverage | null>(() => {
    if (filteredRows.length === 0) return null;
    const meanOf = (key: keyof OeeRow) =>
      filteredRows.reduce((sum, row) => sum + (row[key] as number), 0) / filteredRows.length;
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
      standardCycleTime: filteredRows[0].standardCycleTime,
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
      machineCount: filteredRows.length,
    };
  }, [filteredRows]);

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
  }

  function resetAllFilters() {
    setMode("month");
    setMonth(currentMonth);
    setFromMonth(currentMonth);
    setToMonth(currentMonth);
    setSearchInput("");
    setSearch("");
    setTargetStatus("all");
    setPage(1);
  }

  const isCustomPeriod = mode === "range" || month !== currentMonth;
  const activeFilterCount =
    (isCustomPeriod ? 1 : 0) + (search ? 1 : 0) + (targetStatus !== "all" ? 1 : 0);

  function handleExport() {
    if (!report || invalidForm) return;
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
    fromMonth,
    setFromMonth,
    toMonth,
    setToMonth,
    searchInput,
    setSearchInput,
    search,
    clearSearch,
    targetStatus,
    setTargetStatus,
    statusCounts,
    isCustomPeriod,
    activeFilterCount,
    resetAllFilters,
    page: currentPage,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    dateRange,
    historyYear,
    activeMonth,
    invalidForm,
    report,
    history,
    historyLoading,
    rows: filteredRows,
    pageRows,
    average,
    loading,
    error,
    exporting,
    load: reloadAll,
    selectHistoryMonth,
    handleExport,
  };
}
