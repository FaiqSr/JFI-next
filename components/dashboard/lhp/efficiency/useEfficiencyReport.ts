"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getEfficiency } from "@/lib/client/api";
import { LHP_AREAS } from "@/lib/client/config/areas";
import { getCurrentMonth, getMonthDateRange } from "@/lib/client/format/date";
import { useLhpAreaScope } from "@/lib/client/hooks/use-lhp-area-scope";
import { useUrlFilterSync } from "@/lib/client/hooks/use-url-filters";
import type { EfficiencyResponse, EfficiencyView, LhpArea } from "@/lib/client/types";
import { getEfficiencyColumns } from "./columns";
import { exportEfficiencyExcel } from "./export-efficiency";

const MONTH_RE = /^\d{4}-\d{2}$/;

function parseLhpArea(raw: string | null): LhpArea | null {
  if (!raw) return null;
  return (LHP_AREAS as readonly string[]).includes(raw) ? (raw as LhpArea) : null;
}

function matchingMonthForRange(dateFrom: string, dateTo: string): string {
  if (!dateFrom || !dateTo) return "";
  const ym = dateFrom.slice(0, 7);
  if (!MONTH_RE.test(ym)) return "";
  const range = getMonthDateRange(ym);
  return range.from === dateFrom && range.to === dateTo ? ym : "";
}

export function useEfficiencyReport({
  entity,
  recap,
}: {
  entity: "machine" | "operator";
  recap: boolean;
}) {
  const scope = useLhpAreaScope();
  const urlParams = useSearchParams();
  const currentMonth = getCurrentMonth();
  const defaultRange = getMonthDateRange(currentMonth);

  const initialArea = scope.lockedArea ?? parseLhpArea(urlParams.get("area")) ?? "RING_1";
  const urlMonth = urlParams.get("month");
  const initialMonth = urlMonth && MONTH_RE.test(urlMonth) ? urlMonth : currentMonth;
  const initialDateFrom = urlParams.get("dateFrom") ?? defaultRange.from;
  const initialDateTo = urlParams.get("dateTo") ?? defaultRange.to;
  const initialSearch = urlParams.get("search") ?? "";
  const initialPage = Math.max(1, Number.parseInt(urlParams.get("page") ?? "1", 10) || 1);

  const [area, setArea] = useState<LhpArea>(initialArea);
  const [month, setMonth] = useState(
    recap ? initialMonth : matchingMonthForRange(initialDateFrom, initialDateTo),
  );
  const [dateFrom, setDateFrom] = useState(initialDateFrom);
  const [dateTo, setDateTo] = useState(initialDateTo);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [page, setPage] = useState(initialPage);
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
  const invalidRange = !recap && (!dateFrom || !dateTo || dateFrom > dateTo);
  const invalidForm = recap ? !month : invalidRange;

  useEffect(() => {
    if (searchInput === search) return;
    const timer = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  useEffect(() => {
    if (detailInput === detailSearch) return;
    const timer = window.setTimeout(() => {
      setDetailSearch(detailInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [detailInput, detailSearch]);

  useUrlFilterSync({
    area: scope.lockedArea ? undefined : area !== "RING_1" ? area : undefined,
    month: recap && month !== currentMonth ? month : undefined,
    dateFrom: !recap && dateFrom !== defaultRange.from ? dateFrom : undefined,
    dateTo: !recap && dateTo !== defaultRange.to ? dateTo : undefined,
    search: search || undefined,
    page: page > 1 ? String(page) : undefined,
  });

  const load = useCallback(async () => {
    if (scope.forbidden || invalidForm) {
      setLoading(false);
      return;
    }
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
    invalidForm,
  ]);

  useEffect(() => {
    if (scope.forbidden) return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, scope.forbidden]);

  const columns = useMemo(() => getEfficiencyColumns(entity, isHours), [entity, isHours]);

  function handleDateFromChange(nextFrom: string) {
    setDateFrom(nextFrom);
    setMonth(matchingMonthForRange(nextFrom, dateTo));
    setPage(1);
  }

  function handleDateToChange(nextTo: string) {
    setDateTo(nextTo);
    setMonth(matchingMonthForRange(dateFrom, nextTo));
    setPage(1);
  }

  function handleMonthChange(nextMonth: string) {
    setMonth(nextMonth);
    if (nextMonth && MONTH_RE.test(nextMonth)) {
      const range = getMonthDateRange(nextMonth);
      setDateFrom(range.from);
      setDateTo(range.to);
    }
    setPage(1);
  }

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
  }

  function clearDetailSearch() {
    setDetailInput("");
    setDetailSearch("");
    setPage(1);
  }

  function resetAllFilters() {
    if (selection) {
      clearDetailSearch();
      return;
    }
    const cur = getCurrentMonth();
    const range = getMonthDateRange(cur);
    setMonth(cur);
    setDateFrom(range.from);
    setDateTo(range.to);
    setSearchInput("");
    setSearch("");
    setPage(1);
  }

  const isCustomPeriod = recap
    ? month !== currentMonth
    : dateFrom !== defaultRange.from || dateTo !== defaultRange.to;

  const activeFilterCount = selection
    ? detailSearch
      ? 1
      : 0
    : (isCustomPeriod ? 1 : 0) + (search ? 1 : 0);

  function handleExport() {
    if (!report || invalidForm) return;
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
    handleMonthChange,
    dateFrom,
    handleDateFromChange,
    dateTo,
    handleDateToChange,
    searchInput,
    setSearchInput,
    search,
    clearSearch,
    page,
    setPage,
    pageSize,
    setPageSize,
    selection,
    detailInput,
    setDetailInput,
    detailSearch,
    clearDetailSearch,
    isCustomPeriod,
    activeFilterCount,
    resetAllFilters,
    report,
    loading,
    error,
    exporting,
    view,
    isHours,
    invalidRange,
    invalidForm,
    columns,
    load,
    handleExport,
    openDetail,
    closeDetail,
  };
}
