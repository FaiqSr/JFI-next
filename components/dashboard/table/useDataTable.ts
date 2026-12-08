"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { getQuickDateRange, type DateQuickPreset } from "@/lib/client/format/date";
import type { Pagination } from "@/lib/client/types";
import type { DataTableColumn, DataTableProps } from "./types";

/**
 * Mengelola state filter, debounce pencarian, fetch server, pengurutan sisi client,
 * dan ekspor Excel untuk komponen `DataTable`.
 */
export function useDataTable<T extends Record<string, unknown>>({
  columns,
  server,
  title,
  reloadToken = 0,
  onTotalChange,
  onRowsChange,
  onExport,
}: Pick<
  DataTableProps<T>,
  "columns" | "server" | "title" | "reloadToken" | "onTotalChange" | "onRowsChange" | "onExport"
>) {
  const [rows, setRows] = useState<T[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    pageSize: 15,
    total: 0,
    totalPages: 1,
  });
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [jobDesc, setJobDesc] = useState<string[]>([]);
  const [activePreset, setActivePreset] = useState<DateQuickPreset | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Debounce input pencarian 300ms sebelum memicu fetch ulang.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setError(null);
    try {
      const result = await server.fetcher({ search, dateFrom, dateTo, jobDesc, page, pageSize });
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
  }, [server, search, dateFrom, dateTo, jobDesc, page, pageSize]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, dateFrom, dateTo, jobDesc, page, pageSize, reloadToken]);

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
    const range = getQuickDateRange(preset);
    setActivePreset(preset);
    setDateFrom(range.dateFrom);
    setDateTo(range.dateTo);
    setPage(1);
  }

  function updateDateRange(nextFrom: string, nextTo: string) {
    setDateFrom(nextFrom);
    setDateTo(nextTo);
    setActivePreset(null);
    setPage(1);
  }

  function updateJobDesc(next: string[]) {
    setJobDesc(next);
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
    if (onExport) {
      setError(null);
      setExporting(true);
      try {
        await onExport({ search, dateFrom, dateTo, jobDesc });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal mengekspor data.");
      } finally {
        setExporting(false);
      }
      return;
    }

    try {
      const result = await server.fetcher({ search, dateFrom, dateTo, jobDesc, page: 1, pageSize: 1000 });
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

  return {
    rows,
    displayRows,
    pagination,
    searchInput,
    setSearchInput,
    dateFrom,
    dateTo,
    jobDesc,
    activePreset,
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
    handleSort,
    handleExport,
  };
}
