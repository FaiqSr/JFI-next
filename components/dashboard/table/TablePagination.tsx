"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE_OPTIONS = [10, 20, 30, 50, 100];

export function TablePagination({
  page,
  pageSize,
  total,
  totalPages,
  loading,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  loading: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-neutral-200/80 bg-neutral-50/70 px-4 py-3 text-xs">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="font-mono tabular-nums text-neutral-500">
          <span className="font-medium text-neutral-900">{total > 0 ? (page - 1) * pageSize + 1 : 0}</span>
          {"–"}
          <span className="font-medium text-neutral-900">{Math.min(page * pageSize, total)}</span>
          {" dari "}
          <span className="font-medium text-neutral-900">{total.toLocaleString("id-ID")}</span>
        </p>
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          aria-label="Jumlah baris per halaman"
          className="h-8 rounded-lg border border-neutral-200 bg-white px-2 font-mono text-xs font-medium text-neutral-700 outline-none transition-colors hover:border-neutral-300 focus:border-neutral-900"
        >
          {PAGE_SIZE_OPTIONS.map((size) => (
            <option key={size} value={size}>
              {size} / hal
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page === 1 || loading}
          className="btn btn-secondary btn-compact"
        >
          <ChevronLeft size={14} strokeWidth={1.5} />
          Sebelumnya
        </button>
        <span className="px-1 font-mono text-xs tabular-nums text-neutral-600">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages || loading}
          className="btn btn-secondary btn-compact"
        >
          Berikutnya
          <ChevronRight size={14} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
