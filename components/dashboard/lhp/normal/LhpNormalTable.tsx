"use client";

import { ChevronLeft, ChevronRight, Table2 } from "lucide-react";
import { formatInteger } from "@/lib/client/format/number";
import type { LhpResponse, LhpRow } from "@/lib/client/types";
import {
  LHP_NORMAL_COLUMNS,
  LHP_NORMAL_TABLE_MIN_WIDTH,
  renderLhpNormalRowCells,
} from "./columns";

const PAGE_SIZE_OPTIONS = [25, 50, 100];

export function LhpNormalTable({
  data,
  loading,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  data: LhpResponse | null;
  loading: boolean;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const columnCount = LHP_NORMAL_COLUMNS.length;
  const totalPages = data?.pagination.totalPages ?? 1;

  return (
    <div className="card-panel overflow-hidden" aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-neutral-200/80 bg-neutral-50/70 px-5 py-3">
        <div className="flex items-center gap-2">
          <Table2 size={14} strokeWidth={1.5} className="text-neutral-400" />
          <h3 className="text-sm font-medium text-neutral-900">Tabel LHP Normal</h3>
        </div>
        <p className="text-xs text-neutral-500">Jam kerja (jam) · Menit, jam produksi, stop A–F (menit)</p>
      </div>

      <div className="overflow-x-auto">
        <table className={`w-full ${LHP_NORMAL_TABLE_MIN_WIDTH} border-collapse text-left text-sm`}>
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              {LHP_NORMAL_COLUMNS.map((column) => (
                <th
                  key={column.header}
                  className={`table-header whitespace-nowrap ${column.minWidthClass ?? ""}${
                    column.numeric ? " text-right" : ""
                  }`}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, index) => (
                <tr key={`skeleton-${index}`} className="border-b border-slate-100">
                  <td colSpan={columnCount} className="px-4 py-3">
                    <div className="h-3.5 animate-pulse rounded-md bg-slate-100" />
                  </td>
                </tr>
              ))
            ) : !data?.data.length ? (
              <tr>
                <td colSpan={columnCount} className="px-4 py-12 text-center text-sm text-slate-400">
                  Tidak ada data yang ditemukan.
                </td>
              </tr>
            ) : (
              data.data.map((row: LhpRow, index) => (
                <tr
                  key={row.id}
                  className="border-b border-slate-100 transition-colors duration-100 hover:bg-slate-50"
                >
                  {renderLhpNormalRowCells(row, (page - 1) * pageSize + index + 1)}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-slate-200 bg-slate-50 px-5 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="tabular-nums text-slate-600">
            {formatInteger(data?.pagination.total ?? 0)} baris
            {data?.summaryCapped ? " · ringkasan dibatasi" : ""}
            {data?.truncated ? " · hasil dipotong" : ""}
          </p>
          <label className="flex items-center gap-2">
            <span className="field-label">Baris</span>
            <select
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
              className="h-9 cursor-pointer rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-700 outline-none transition-colors focus:border-slate-500"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => onPageChange(Math.max(1, page - 1))}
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
            disabled={page >= totalPages || loading}
            onClick={() => onPageChange(page + 1)}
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
