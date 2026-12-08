"use client";

import { Download, RefreshCw, Search, X } from "lucide-react";
import type { Option } from "@/lib/client/config/options";
import type { DateQuickPreset } from "@/lib/client/format/date";
import { JobDescFilter } from "./JobDescFilter";

const QUICK_PRESETS: { id: DateQuickPreset; label: string }[] = [
  { id: "today", label: "Hari ini" },
  { id: "7d", label: "7 hari" },
  { id: "30d", label: "30 hari" },
];

export function TableToolbar({
  withQuickFilter,
  withDateFilter,
  withSearch,
  searchPlaceholder,
  searchInput,
  onSearchChange,
  dateFrom,
  dateTo,
  onDateRangeChange,
  activePreset,
  onApplyPreset,
  jobDescOptions,
  jobDesc,
  onJobDescChange,
  exporting,
  onExport,
}: {
  withQuickFilter: boolean;
  withDateFilter: boolean;
  withSearch: boolean;
  searchPlaceholder: string;
  searchInput: string;
  onSearchChange: (value: string) => void;
  dateFrom: string;
  dateTo: string;
  onDateRangeChange: (from: string, to: string) => void;
  activePreset: DateQuickPreset | null;
  onApplyPreset: (preset: DateQuickPreset) => void;
  jobDescOptions?: Option[];
  jobDesc: string[];
  onJobDescChange: (next: string[]) => void;
  exporting: boolean;
  onExport: () => void;
}) {
  const hasRangeFilter = Boolean(dateFrom || dateTo);

  return (
    <div className="flex flex-wrap items-center gap-2.5 border-b border-neutral-200/80 bg-neutral-50/70 px-4 py-3">
      {withQuickFilter ? (
        <div className="tab-bar" role="group" aria-label="Filter cepat">
          {QUICK_PRESETS.map((item) => {
            const isActive = activePreset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onApplyPreset(item.id)}
                className={`tab-item h-7 px-2.5 text-xs ${isActive ? "tab-item-active" : ""}`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      ) : null}

      {withDateFilter ? (
        <div className="control w-full sm:w-auto">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => onDateRangeChange(e.target.value, dateTo)}
            className="control-input text-xs tabular-nums"
            aria-label="Tanggal mulai"
          />
          <span className="control-label">s/d</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => onDateRangeChange(dateFrom, e.target.value)}
            className="control-input text-xs tabular-nums"
            aria-label="Tanggal selesai"
          />
          {hasRangeFilter ? (
            <button
              type="button"
              onClick={() => onDateRangeChange("", "")}
              className="shrink-0 rounded p-0.5 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
              aria-label="Hapus rentang tanggal"
            >
              <X size={13} strokeWidth={1.5} />
            </button>
          ) : null}
        </div>
      ) : null}

      {withSearch ? (
        <div className="control min-w-44 flex-1 lg:max-w-64">
          <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            className="control-input"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="shrink-0 rounded p-0.5 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
              aria-label="Bersihkan pencarian"
            >
              <X size={13} strokeWidth={1.5} />
            </button>
          ) : null}
        </div>
      ) : null}

      {jobDescOptions && jobDescOptions.length > 0 ? (
        <JobDescFilter options={jobDescOptions} selected={jobDesc} onChange={onJobDescChange} />
      ) : null}

      <button
        type="button"
        className="btn btn-secondary btn-default lg:ml-auto"
        onClick={onExport}
        disabled={exporting}
      >
        {exporting ? (
          <RefreshCw size={14} strokeWidth={1.5} className="animate-spin" />
        ) : (
          <Download size={14} strokeWidth={1.5} />
        )}
        {exporting ? "Menyiapkan..." : "Export Excel"}
      </button>
    </div>
  );
}
