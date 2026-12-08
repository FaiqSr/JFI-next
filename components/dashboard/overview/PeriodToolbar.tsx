"use client";

import { Calendar, RefreshCw } from "lucide-react";
import { OVERVIEW_PRESETS, type OverviewPreset } from "./period";

export function PeriodToolbar({
  preset,
  draftFrom,
  draftTo,
  dirty,
  invalid,
  loading,
  onPreset,
  onDraftFromChange,
  onDraftToChange,
  onApply,
}: {
  preset: OverviewPreset;
  draftFrom: string;
  draftTo: string;
  dirty: boolean;
  invalid: boolean;
  loading: boolean;
  onPreset: (preset: OverviewPreset) => void;
  onDraftFromChange: (value: string) => void;
  onDraftToChange: (value: string) => void;
  onApply: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="tab-bar" role="group" aria-label="Preset periode">
          {OVERVIEW_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onPreset(item.id)}
              aria-pressed={preset === item.id}
              className={`tab-item h-7 px-2.5 text-xs ${
                preset === item.id ? "tab-item-active" : ""
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="control w-full sm:w-auto">
            <Calendar size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
            <input
              type="date"
              value={draftFrom}
              onChange={(e) => onDraftFromChange(e.target.value)}
              className="control-input text-xs tabular-nums"
              aria-label="Tanggal mulai"
            />
            <span className="control-label">s/d</span>
            <input
              type="date"
              value={draftTo}
              onChange={(e) => onDraftToChange(e.target.value)}
              className="control-input text-xs tabular-nums"
              aria-label="Tanggal selesai"
            />
          </div>

          <button
            type="button"
            onClick={onApply}
            disabled={loading || invalid}
            className={`btn btn-default ${dirty ? "btn-primary" : "btn-secondary"}`}
          >
            {loading ? <RefreshCw size={14} strokeWidth={1.5} className="animate-spin" /> : null}
            {loading ? "Memuat..." : "Terapkan"}
          </button>
        </div>
      </div>

      {invalid ? (
        <p className="text-xs text-red-600">Tanggal mulai harus sebelum tanggal selesai</p>
      ) : null}
    </div>
  );
}
