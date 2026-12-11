"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Table2 } from "lucide-react";
import { formatNumber } from "@/lib/client/format/number";
import type { OeeAverage, OeeRow, OeeSummary } from "@/lib/client/types";
import { TableEmptyState } from "@/components/dashboard/filters/TableEmptyState";
import { TableSkeletonRows } from "@/components/dashboard/filters/TableSkeletonRows";
import {
  formatOeeCell,
  OEE_COLUMNS,
  OEE_IDENTITY_COLUMNS,
  OEE_TABLE_MIN_WIDTH,
} from "./columns";

const PAGE_SIZE_OPTIONS = [25, 50, 100];

export function OeeTable({
  loading,
  rows,
  pageRows,
  summary,
  average,
  loadingMinutesPerShift,
  page,
  pageSize,
  totalPages,
  onPageChange,
  onPageSizeChange,
  chips,
  hasActiveFilters = false,
  onResetFilters,
}: {
  loading: boolean;
  rows: OeeRow[];
  pageRows: OeeRow[];
  summary?: OeeSummary;
  average: OeeAverage | null;
  loadingMinutesPerShift: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  chips?: ReactNode;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
}) {
  const colSpan = OEE_IDENTITY_COLUMNS + OEE_COLUMNS.length;

  return (
    <div className="card-panel overflow-hidden" aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-neutral-200/80 bg-neutral-50/70 px-5 py-3">
        <div className="flex items-center gap-2">
          <Table2 size={14} strokeWidth={1.5} className="text-neutral-400" />
          <h3 className="text-sm font-medium text-neutral-900">Rekap OEE per mesin</h3>
        </div>
        <p className="text-xs text-neutral-500">
          Satuan waktu: menit · Loading Time = {formatNumber(loadingMinutesPerShift, 0)} × jumlah shift − preventive · OEE = Availability × Performance × Quality
        </p>
      </div>

      {chips}

      <div className="overflow-x-auto" role="region" aria-label="Tabel laporan OEE" tabIndex={0}>
        <table className={`w-max ${OEE_TABLE_MIN_WIDTH} border-collapse text-sm tabular-nums`}>
          <thead className="bg-neutral-50 text-left">
            <tr className="border-b border-neutral-200/80">
              <th scope="col" className="table-header sticky top-0 z-10 w-14">
                No.
              </th>
              <th scope="col" className="table-header sticky top-0 z-10 min-w-40">
                Machine
              </th>
              {OEE_COLUMNS.map((col) => (
                <th
                  scope="col"
                  key={col.header}
                  className={`table-header sticky top-0 z-10 whitespace-nowrap ${col.minWidthClass ?? ""} ${
                    col.numeric ? "text-right" : ""
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableSkeletonRows colSpan={colSpan} />
            ) : rows.length === 0 ? (
              <TableEmptyState
                colSpan={colSpan}
                hasActiveFilters={hasActiveFilters}
                emptyTitle="Belum ada data OEE pada periode ini."
                onResetFilters={onResetFilters}
              />
            ) : (
              pageRows.map((row, index) => (
                <tr className="border-t border-neutral-100 hover:bg-neutral-50" key={row.machineKey}>
                  <td className="table-cell font-mono text-xs tabular-nums text-neutral-400">
                    {(page - 1) * pageSize + index + 1}
                  </td>
                  <th scope="row" className="table-cell whitespace-nowrap text-left font-medium text-neutral-900">
                    {row.machine}
                  </th>
                  {OEE_COLUMNS.map((col) => (
                    <td
                      key={col.header}
                      className={`table-cell whitespace-nowrap ${col.numeric ? "text-right" : ""} ${
                        col.header === "OEE" ? "font-semibold text-neutral-900" : ""
                      }`}
                    >
                      {formatOeeCell(row, col)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          {summary && rows.length > 0 ? (
            <tfoot className="border-t-2 border-neutral-200 bg-neutral-50 font-semibold text-neutral-900">
              <tr className="border-b border-neutral-200">
                <td className="table-cell" />
                <td className="table-cell whitespace-nowrap text-left">TOTAL</td>
                {OEE_COLUMNS.map((col) => (
                  <td
                    key={col.header}
                    className={`table-cell whitespace-nowrap ${col.numeric ? "text-right" : ""}`}
                  >
                    {formatOeeCell(summary, col)}
                  </td>
                ))}
              </tr>
              {average ? (
                <tr>
                  <td className="table-cell" />
                  <td className="table-cell whitespace-nowrap text-left">
                    RATA-RATA ({average.machineCount} mesin)
                  </td>
                  {OEE_COLUMNS.map((col) => (
                    <td
                      key={col.header}
                      className={`table-cell whitespace-nowrap ${col.numeric ? "text-right" : ""}`}
                    >
                      {formatOeeCell(average, col)}
                    </td>
                  ))}
                </tr>
              ) : null}
            </tfoot>
          ) : null}
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-neutral-200/80 bg-neutral-50/70 px-5 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p role="status" className="font-mono text-xs tabular-nums text-neutral-500">
            {rows.length} mesin · Halaman {page} / {totalPages}
          </p>
          <label className="flex items-center gap-2">
            <span className="field-label">Baris</span>
            <select
              value={pageSize}
              className="h-8 cursor-pointer rounded-lg border border-neutral-200 bg-white px-2 font-mono text-xs font-medium text-neutral-700 outline-none transition-colors hover:border-neutral-300 focus:border-neutral-900"
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-secondary btn-compact"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            <ChevronLeft size={14} strokeWidth={1.5} />
            Sebelumnya
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-compact"
            disabled={loading || page >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          >
            Berikutnya
            <ChevronRight size={14} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );
}
