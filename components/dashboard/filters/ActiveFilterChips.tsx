"use client";

import { RotateCcw, X } from "lucide-react";

export interface FilterChipItem {
  id: string;
  label: string;
  value: string;
  onRemove: () => void;
}

export function ActiveFilterChips({
  chips,
  onResetAll,
  resultSummary,
  className = "",
}: {
  chips: FilterChipItem[];
  onResetAll: () => void;
  resultSummary?: string;
  className?: string;
}) {
  if (chips.length === 0 && !resultSummary) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-neutral-200/80 bg-white px-4 py-2.5 text-xs ${className}`}
    >
      <div className="flex flex-wrap items-center gap-1.5" role="list" aria-label="Filter aktif">
        {chips.map((chip) => (
          <span
            key={chip.id}
            role="listitem"
            className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-100/90 py-1 pl-2.5 pr-1.5 text-xs text-neutral-800"
          >
            <span className="text-neutral-500">{chip.label}:</span>
            <span className="max-w-44 truncate font-medium text-neutral-900">{chip.value}</span>
            <button
              type="button"
              onClick={chip.onRemove}
              aria-label={`Hapus filter ${chip.label}: ${chip.value}`}
              className="grid size-4 shrink-0 place-items-center rounded text-neutral-500 transition-colors hover:bg-neutral-200 hover:text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neutral-900"
            >
              <X size={11} strokeWidth={2} />
            </button>
          </span>
        ))}

        {chips.length > 0 ? (
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neutral-900"
          >
            <RotateCcw size={12} strokeWidth={1.75} />
            Reset semua filter
          </button>
        ) : null}
      </div>

      {resultSummary ? (
        <span
          className="shrink-0 font-mono text-xs tabular-nums text-neutral-500"
          aria-live="polite"
        >
          {resultSummary}
        </span>
      ) : null}
    </div>
  );
}
