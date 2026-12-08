"use client";

import { Download, Search, X } from "lucide-react";
import type { Option } from "@/lib/client/config/options";
import type { DateQuickPreset } from "@/lib/client/format/date";
import { JobDescFilter } from "./JobDescFilter";

const QUICK_PRESETS: { id: DateQuickPreset; label: string }[] = [
  { id: "today", label: "Hari Ini" },
  { id: "7d", label: "7 Hari" },
  { id: "30d", label: "30 Hari" },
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
    <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
      <div className="flex flex-col gap-3">
        {withQuickFilter ? (
          <div className="w-full lg:w-auto">
            <span className="field-label mb-1 block">Filter Cepat</span>
            <div className="grid grid-cols-3 gap-2 lg:inline-grid lg:w-auto">
              {QUICK_PRESETS.map((item) => {
                const isActive = activePreset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onApplyPreset(item.id)}
                    className={`h-9 rounded-lg border px-3 text-xs font-bold transition-colors duration-150 ${
                      isActive
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          {withDateFilter ? (
            <div className="control w-full lg:w-auto">
              <span className="control-label">Dari</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => onDateRangeChange(e.target.value, dateTo)}
                className="control-input"
                aria-label="Tanggal mulai"
              />
              <span className="control-label">s/d</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => onDateRangeChange(dateFrom, e.target.value)}
                className="control-input"
                aria-label="Tanggal selesai"
              />
              {hasRangeFilter ? (
                <button
                  type="button"
                  onClick={() => onDateRangeChange("", "")}
                  className="shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-600"
                  aria-label="Hapus rentang tanggal"
                >
                  <X size={12} />
                </button>
              ) : null}
            </div>
          ) : null}

          {withSearch ? (
            <div className="control w-full lg:w-64">
              <Search size={14} className="shrink-0 text-slate-500" />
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
                  className="shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-600"
                  aria-label="Bersihkan pencarian"
                >
                  <X size={12} />
                </button>
              ) : null}
            </div>
          ) : null}

          {jobDescOptions && jobDescOptions.length > 0 ? (
            <JobDescFilter options={jobDescOptions} selected={jobDesc} onChange={onJobDescChange} />
          ) : null}

          <button
            type="button"
            className="btn btn-secondary btn-default rounded-lg lg:ml-auto"
            onClick={onExport}
            disabled={exporting}
          >
            <Download size={13} className={exporting ? "animate-pulse" : undefined} />
            {exporting ? "Menyiapkan..." : "Export Excel"}
          </button>
        </div>
      </div>
    </div>
  );
}
