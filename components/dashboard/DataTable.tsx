"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Eye,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import * as XLSX from "xlsx";
import type { Pagination } from "@/lib/client/types";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
  /** Set to false to disable sorting on this column. */
  sortable?: boolean;
}

export interface DataTableServerConfig<T> {
  fetcher: (params: {
    search: string;
    dateFrom: string;
    dateTo: string;
    page: number;
    pageSize: number;
  }) => Promise<{ data: T[]; pagination: Pagination }>;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  server: DataTableServerConfig<T>;
  rowKey?: (row: T) => string | number;
  onDetail?: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  canEdit?: boolean;
  canDelete?: boolean;
  reloadToken?: number;
  emptyText?: string;
  withDateFilter?: boolean;
  withSearch?: boolean;
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  hideHeader?: boolean;
  searchPlaceholder?: string;
  onTotalChange?: (total: number) => void;
  onRowsChange?: (rows: T[]) => void;
  /**
   * Replaces the built-in "export the visible columns" handler. Receives the
   * active filter so a caller can fetch the full, fixed-header sheet instead.
   */
  onExport?: (params: { search: string; dateFrom: string; dateTo: string }) => Promise<void>;
}

const PAGE_SIZE_OPTIONS = [10, 20, 30, 50, 100];

/**
 * Server-side data panel: identity strip, date/search controls, Excel export,
 * sortable numbered table and integrated pagination.
 */
export function DataTable<T extends Record<string, unknown>>({
  columns,
  server,
  rowKey = (row) => String(row.id ?? ""),
  onDetail,
  onEdit,
  onDelete,
  canEdit = false,
  canDelete = false,
  reloadToken = 0,
  emptyText = "Tidak ada data yang ditemukan.",
  withDateFilter = true,
  withSearch = true,
  title = "Data",
  subtitle,
  eyebrow,
  hideHeader = false,
  searchPlaceholder = "Cari...",
  onTotalChange,
  onRowsChange,
  onExport,
}: DataTableProps<T>) {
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
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Debounce the search box by 300ms.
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
      const result = await server.fetcher({ search, dateFrom, dateTo, page, pageSize });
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
  }, [server, search, dateFrom, dateTo, page, pageSize]);

  // Reload whenever the filters change. Loading state is flipped asynchronously
  // (after the request resolves) to avoid synchronous setState inside the effect.
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, dateFrom, dateTo, page, pageSize, reloadToken]);

  const actionsColumn = Boolean(onDetail || onEdit || onDelete);
  const hasRangeFilter = Boolean(dateFrom || dateTo);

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
        !Number.isNaN(numA) && !Number.isNaN(numB) && String(valA).trim() !== "" && String(valB).trim() !== "";
      const result = bothNumeric
        ? numA - numB
        : String(valA).localeCompare(String(valB), "id", { numeric: true, sensitivity: "base" });
      return sortAsc ? result : -result;
    },
    [sortKey, sortAsc],
  );

  const displayRows = useMemo(() => (sortKey ? [...rows].sort(compareRows) : rows), [rows, sortKey, compareRows]);

  // Report totals / visible rows upward so a page-level KPI strip can render them.
  useEffect(() => {
    onTotalChange?.(pagination.total);
  }, [pagination.total, onTotalChange]);

  useEffect(() => {
    onRowsChange?.(displayRows);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayRows]);

  const total = pagination.total;
  const totalPages = Math.max(1, pagination.totalPages);

  function handleSort(key: string, sortable?: boolean) {
    if (sortable === false) return;
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  }

  async function handleExport() {
    // A caller-provided handler owns the export (fixed header, full dataset).
    if (onExport) {
      setError(null);
      setExporting(true);
      try {
        await onExport({ search, dateFrom, dateTo });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal mengekspor data.");
      } finally {
        setExporting(false);
      }
      return;
    }
    try {
      const result = await server.fetcher({ search, dateFrom, dateTo, page: 1, pageSize: 1000 });
      const sheetRows = result.data.map((row, index) => {
        const out: Record<string, string | number> = { "No.": index + 1 };
        for (const column of columns) {
          const cell = column.render ? column.render(row) : (row[column.key] as string | number);
          out[column.header] =
            typeof cell === "number" || typeof cell === "string" ? cell : String(row[column.key] ?? "");
        }
        return out;
      });
      const sheet = XLSX.utils.json_to_sheet(sheetRows);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Data");
      XLSX.writeFile(book, `${title.replace(/[^\w-]+/g, "_")}.xlsx`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor data.");
    }
  }

  const colSpan = columns.length + 2;

  return (
    <div className="card-panel animate-rise overflow-hidden">
      {!hideHeader ? (
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <h2 className="mt-0.5 text-base font-extrabold tracking-tight text-slate-900">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p> : null}
          </div>
          <span className="text-sm font-semibold tabular-nums text-slate-500">
            {total.toLocaleString("id-ID")} data
          </span>
        </div>
      ) : null}

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-b border-slate-200 bg-slate-50 px-5 py-3">
        <div className="flex w-full flex-col gap-2.5 md:w-auto md:flex-row md:items-center">
          {withDateFilter ? (
            <div className="control w-full md:w-auto">
              <span className="control-label">Dari</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="control-input"
                aria-label="Tanggal mulai"
              />
              <span className="control-label">s/d</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="control-input"
                aria-label="Tanggal selesai"
              />
              {hasRangeFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom("");
                    setDateTo("");
                    setPage(1);
                  }}
                  className="shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-600"
                  aria-label="Hapus rentang tanggal"
                >
                  <X size={12} />
                </button>
              ) : null}
            </div>
          ) : null}

          {withSearch ? (
            <div className="control w-full md:w-64">
              <Search size={14} className="shrink-0 text-slate-500" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="control-input"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-600"
                  aria-label="Bersihkan pencarian"
                >
                  <X size={12} />
                </button>
              ) : null}
            </div>
          ) : null}
        <button
          type="button"
          className="btn btn-secondary btn-default rounded-lg"
          onClick={() => void handleExport()}
          disabled={exporting}
        >

          <Download size={13} className={exporting ? "animate-pulse" : undefined} />
          {exporting ? "Menyiapkan..." : "Export Excel"}
        </button>
        </div>
      </div>

      {error ? (
        <div className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700" role="alert">
          {error}
        </div>
      ) : null}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-190 border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="table-header w-14">No</th>
              {columns.map((col) => {
                const isSorted = sortKey === col.key;
                const sortable = col.sortable !== false;
                return (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key, col.sortable)}
                    className={`table-header ${sortable ? "cursor-pointer select-none hover:text-slate-700" : ""}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="whitespace-nowrap">{col.header}</span>
                      {sortable ? (
                        isSorted ? (
                          <ChevronUp
                            size={12}
                            className={`text-slate-900 transition-transform ${sortAsc ? "" : "rotate-180"}`}
                          />
                        ) : (
                          <ArrowUpDown size={12} className="text-slate-300" />
                        )
                      ) : null}
                    </div>
                  </th>
                );
              })}
              {actionsColumn ? <th className="table-header w-32 text-center">Aksi</th> : null}
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={`skeleton-${i}`} className="border-b border-slate-100">
                  <td colSpan={colSpan} className="px-4 py-3">
                    <div className="h-3.5 animate-pulse rounded-md bg-slate-100" />
                  </td>
                </tr>
              ))
            ) : displayRows.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="px-4 py-12 text-center text-sm text-slate-400">
                  {emptyText}
                </td>
              </tr>
            ) : (
              displayRows.map((row, idx) => (
                <tr
                  key={rowKey(row)}
                  className="border-b border-slate-100 transition-colors duration-100 hover:bg-slate-50"
                >
                  <td className="table-cell font-semibold tabular-nums text-slate-400">
                    {(page - 1) * pageSize + idx + 1}
                  </td>
                  {columns.map((col) => (
                    <td key={col.key} className={`table-cell whitespace-nowrap ${col.className ?? ""}`}>
                      {col.render ? col.render(row) : String(row[col.key] ?? "-")}
                    </td>
                  ))}
                  {actionsColumn ? (
                    <td className="table-cell">
                      <div className="flex items-center justify-center gap-1.5">
                        {onDetail ? (
                          <button
                            type="button"
                            onClick={() => onDetail(row)}
                            className="btn btn-soft btn-compact"
                          >
                            <Eye size={12} />
                            Detail
                          </button>
                        ) : null}
                        {onEdit && canEdit ? (
                          <button
                            type="button"
                            onClick={() => onEdit(row)}
                            className="btn btn-soft btn-compact"
                          >
                            <Pencil size={12} />
                            Edit
                          </button>
                        ) : null}
                        {onDelete && canDelete ? (
                          <button
                            type="button"
                            onClick={() => onDelete(row)}
                            className="btn btn-danger btn-compact"
                          >
                            <Trash2 size={12} />
                            Hapus
                          </button>
                        ) : null}
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-slate-200 bg-slate-50 px-5 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="tabular-nums text-slate-600">
            <strong className="font-bold text-slate-800">{total > 0 ? (page - 1) * pageSize + 1 : 0}</strong>
            {" – "}
            <strong className="font-bold text-slate-800">{Math.min(page * pageSize, total)}</strong>
            {" dari "}
            <strong className="font-bold text-slate-800">{total.toLocaleString("id-ID")}</strong>
          </p>
          <label className="flex items-center gap-2">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Jumlah baris per halaman"
              className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-bold text-slate-700 outline-none transition-colors focus:border-slate-500"
            >
              {PAGE_SIZE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1 || loading}
            className="btn btn-secondary btn-default"
          >
            <ChevronLeft size={14} />
            Sebelumnya
          </button>
          <span className="px-1 font-bold tabular-nums text-slate-700">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || loading}
            className="btn btn-secondary btn-default"
          >
            Berikutnya
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
