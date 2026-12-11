"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import * as XLSX from "xlsx";
import { getQuickDateRange, type DateQuickPreset } from "@/lib/client/format/date";
import { useUrlFilterSync } from "@/lib/client/hooks/use-url-filters";
import type { Pagination } from "@/lib/client/types";
import type { DataTableColumn, DataTableProps } from "./types";

function parsePositiveInt(raw: string | null, fallback: number): number {
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function parseShiftParam(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const n = Number.parseInt(raw, 10);
  return n === 1 || n === 2 ? n : undefined;
}

function detectPreset(dateFrom: string, dateTo: string): DateQuickPreset | null {
  if (!dateFrom || !dateTo) return null;
  for (const preset of ["today", "7d", "30d"] as const) {
    const range = getQuickDateRange(preset);
    if (range.dateFrom === dateFrom && range.dateTo === dateTo) return preset;
  }
  return null;
}

export function useDataTable<T extends Record<string, unknown>>({
  columns,
  server,
  title,
  reloadToken = 0,
  syncUrl = true,
  onTotalChange,
  onRowsChange,
  onExport,
}: Pick<
  DataTableProps<T>,
  "columns" | "server" | "title" | "reloadToken" | "syncUrl" | "onTotalChange" | "onRowsChange" | "onExport"
>) {
  const urlParams = useSearchParams();

  const initialSearch = syncUrl ? (urlParams.get("search") ?? "") : "";
  const initialDateFrom = syncUrl ? (urlParams.get("dateFrom") ?? "") : "";
  const initialDateTo = syncUrl ? (urlParams.get("dateTo") ?? "") : "";
  const initialJobDesc = syncUrl ? urlParams.getAll("jobDesc").filter(Boolean) : [];
  const initialShift = syncUrl ? parseShiftParam(urlParams.get("shift")) : undefined;
  const initialHasReject = syncUrl ? urlParams.get("hasReject") === "1" : false;
  const initialProductName = syncUrl ? urlParams.getAll("productName").filter(Boolean) : [];
  const initialPage = syncUrl ? parsePositiveInt(urlParams.get("page"), 1) : 1;
  const initialPageSize = syncUrl ? parsePositiveInt(urlParams.get("pageSize"), 10) : 10;

  const [rows, setRows] = useState<T[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: initialPage,
    pageSize: initialPageSize,
    total: 0,
    totalPages: 1,
  });
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [dateFrom, setDateFrom] = useState(initialDateFrom);
  const [dateTo, setDateTo] = useState(initialDateTo);
  const [jobDesc, setJobDesc] = useState<string[]>(initialJobDesc);
  const [shift, setShift] = useState<number | undefined>(initialShift);
  const [hasReject, setHasReject] = useState<boolean>(initialHasReject);
  const [productName, setProductName] = useState<string[]>(initialProductName);
  const [activePreset, setActivePreset] = useState<DateQuickPreset | null>(() =>
    detectPreset(initialDateFrom, initialDateTo),
  );
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  useEffect(() => {
    if (searchInput === search) return;
    const timer = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  useUrlFilterSync(
    {
      search: search || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      jobDesc: jobDesc.length > 0 ? jobDesc : undefined,
      shift: shift !== undefined ? String(shift) : undefined,
      hasReject: hasReject ? "1" : undefined,
      productName: productName.length > 0 ? productName : undefined,
      page: page > 1 ? String(page) : undefined,
      pageSize: pageSize !== 10 ? String(pageSize) : undefined,
    },
    syncUrl,
  );

  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (invalidDateRange) {
      setLoading(false);
      return;
    }
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const result = await server.fetcher({
        search,
        dateFrom,
        dateTo,
        jobDesc,
        shift,
        hasReject: hasReject || undefined,
        productName,
        page,
        pageSize,
      });
      if (id !== requestId.current) return;
      setRows(result.data);
      setPagination(result.pagination);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
      setRows([]);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [server, search, dateFrom, dateTo, jobDesc, shift, hasReject, productName, page, pageSize, invalidDateRange]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, reloadToken]);

  const compareRows = useCallback(
    (a: T, b: T) => {
      if (!sortKey) return 0;
      const valA = a[sortKey];
      const valB = b[sortKey];
      if (valA === valB) return 0;
      if (valA === undefined || valA === null || valA === "") return 1;
      if (valB === undefined || valB === null || valB === "") return -1;
      const numA = Number(valA);
      const numB = Number(valB);
      const bothNumeric =
        !Number.isNaN(numA) &&
        !Number.isNaN(numB) &&
        String(valA).trim() !== "" &&
        String(valB).trim() !== "";
      const result = bothNumeric
        ? numA - numB
        : String(valA).localeCompare(String(valB), "id", { numeric: true, sensitivity: "base" });
      return sortAsc ? result : -result;
    },
    [sortKey, sortAsc],
  );

  const displayRows = useMemo(
    () => (sortKey ? [...rows].sort(compareRows) : rows),
    [rows, sortKey, compareRows],
  );

  useEffect(() => {
    onTotalChange?.(pagination.total);
  }, [pagination.total, onTotalChange]);

  useEffect(() => {
    onRowsChange?.(displayRows);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayRows]);

  function applyQuickPreset(preset: DateQuickPreset) {
    if (activePreset === preset) {
      setActivePreset(null);
      setDateFrom("");
      setDateTo("");
      setPage(1);
      return;
    }
    const range = getQuickDateRange(preset);
    setActivePreset(preset);
    setDateFrom(range.dateFrom);
    setDateTo(range.dateTo);
    setPage(1);
  }

  function updateDateRange(nextFrom: string, nextTo: string) {
    setDateFrom(nextFrom);
    setDateTo(nextTo);
    setActivePreset(detectPreset(nextFrom, nextTo));
    setPage(1);
  }

  function updateJobDesc(next: string[]) {
    setJobDesc(next);
    setPage(1);
  }

  function updateShift(next: number | undefined) {
    setShift(next);
    setPage(1);
  }

  function updateHasReject(next: boolean) {
    setHasReject(next);
    setPage(1);
  }

  function updateProductName(next: string[]) {
    setProductName(next);
    setPage(1);
  }

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
  }

  function resetAllFilters() {
    setSearchInput("");
    setSearch("");
    setDateFrom("");
    setDateTo("");
    setActivePreset(null);
    setJobDesc([]);
    setShift(undefined);
    setHasReject(false);
    setProductName([]);
    setPage(1);
  }

  function handleSort(key: string, sortable?: boolean) {
    if (sortable === false) return;
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  }

  async function handleExport() {
    if (invalidDateRange) return;
    const filterPayload = {
      search,
      dateFrom,
      dateTo,
      jobDesc,
      shift,
      hasReject: hasReject || undefined,
      productName,
    };

    if (onExport) {
      setError(null);
      setExporting(true);
      try {
        await onExport(filterPayload);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal mengekspor data.");
      } finally {
        setExporting(false);
      }
      return;
    }

    try {
      const result = await server.fetcher({ ...filterPayload, page: 1, pageSize: 1000 });
      const sheetRows = result.data.map((row, index) => {
        const out: Record<string, string | number> = { "No.": index + 1 };
        for (const column of columns as DataTableColumn<T>[]) {
          const cell = column.render ? column.render(row) : (row[column.key] as string | number);
          out[column.header] =
            typeof cell === "number" || typeof cell === "string" ? cell : String(row[column.key] ?? "");
        }
        return out;
      });
      const sheet = XLSX.utils.json_to_sheet(sheetRows);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Data");
      XLSX.writeFile(book, `${(title ?? "Data").replace(/[^\w-]+/g, "_")}.xlsx`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor data.");
    }
  }

  const activeFilterCount =
    (search ? 1 : 0) +
    (dateFrom || dateTo ? 1 : 0) +
    jobDesc.length +
    (shift !== undefined ? 1 : 0) +
    (hasReject ? 1 : 0) +
    productName.length;

  return {
    rows,
    displayRows,
    pagination,
    searchInput,
    setSearchInput,
    search,
    clearSearch,
    dateFrom,
    dateTo,
    invalidDateRange,
    jobDesc,
    shift,
    hasReject,
    productName,
    activePreset,
    activeFilterCount,
    page,
    setPage,
    pageSize,
    setPageSize,
    sortKey,
    sortAsc,
    loading,
    error,
    exporting,
    applyQuickPreset,
    updateDateRange,
    updateJobDesc,
    updateShift,
    updateHasReject,
    updateProductName,
    resetAllFilters,
    handleSort,
    handleExport,
  };
}
