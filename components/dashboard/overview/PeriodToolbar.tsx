"use client";

import { Calendar, Gauge, RefreshCw, SlidersHorizontal } from "lucide-react";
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
    <section className="card-panel animate-rise overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200 bg-slate-50 px-5 py-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={15} className="text-slate-400" />
          <h3 className="text-sm font-extrabold tracking-tight text-slate-900">Periode Laporan</h3>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-5">
        <div>
          <p className="field-label mb-2">Preset Cepat</p>
          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
            {OVERVIEW_PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPreset(item.id)}
                className={`h-9 rounded-lg border px-3.5 text-xs font-bold transition-colors duration-150 ${
                  preset === item.id
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="field-label mb-2">Rentang Khusus</p>
            <div className="control w-full sm:w-auto">
              <Calendar size={14} className="shrink-0 text-slate-400" />
              <input
                type="date"
                value={draftFrom}
                onChange={(e) => onDraftFromChange(e.target.value)}
                className="control-input"
                aria-label="Tanggal mulai"
              />
              <span className="control-label">s/d</span>
              <input
                type="date"
                value={draftTo}
                onChange={(e) => onDraftToChange(e.target.value)}
                className="control-input"
                aria-label="Tanggal selesai"
              />
            </div>
            {invalid ? (
              <p className="mt-2 text-xs font-semibold text-red-600">
                Tanggal mulai harus sebelum tanggal selesai.
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onApply}
              disabled={loading || invalid}
              className="btn btn-primary btn-primary-size"
            >
              {loading ? <RefreshCw size={13} className="animate-spin" /> : <Calendar size={13} />}
              {loading ? "Memuat..." : "Terapkan"}
            </button>
            <button
              type="button"
              onClick={() => onPreset("all")}
              disabled={loading}
              className="btn btn-secondary btn-default"
            >
              Reset
            </button>
          </div>
        </div>

        {dirty && !invalid ? (
          <p className="flex items-center gap-1.5 text-xs text-amber-600">
            <Gauge size={13} />
            Ada perubahan periode yang belum diterapkan.
          </p>
        ) : null}
      </div>
    </section>
  );
}
