"use client";

import { RotateCcw, SearchX } from "lucide-react";

export function TableEmptyState({
  colSpan,
  hasActiveFilters,
  emptyTitle = "Tidak ada data yang ditemukan",
  filteredTitle = "Tidak ada hasil yang cocok dengan filter",
  filteredHint = "Coba ubah kata kunci atau hapus sebagian filter aktif.",
  onResetFilters,
}: {
  colSpan: number;
  hasActiveFilters: boolean;
  emptyTitle?: string;
  filteredTitle?: string;
  filteredHint?: string;
  onResetFilters?: () => void;
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-12 text-center">
        <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
          <div className="grid size-9 place-items-center rounded-full bg-neutral-100 text-neutral-400">
            <SearchX size={16} strokeWidth={1.75} />
          </div>
          <p className="text-sm font-medium text-neutral-700">
            {hasActiveFilters ? filteredTitle : emptyTitle}
          </p>
          {hasActiveFilters ? (
            <>
              <p className="text-xs text-neutral-500">{filteredHint}</p>
              {onResetFilters ? (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="btn btn-secondary btn-compact mt-1"
                >
                  <RotateCcw size={12} strokeWidth={1.75} />
                  Hapus semua filter
                </button>
              ) : null}
            </>
          ) : null}
        </div>
      </td>
    </tr>
  );
}
