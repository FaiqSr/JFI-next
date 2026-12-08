"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import { AREA_LABELS, LHP_AREAS } from "@/lib/client/config/areas";
import { getCurrentMonth } from "@/lib/client/format/date";
import type { LhpAreaSelection } from "@/lib/client/types";
import type { OeePeriodMode } from "./useOeeReport";

export function OeeFilters({
  area,
  lockedArea,
  canSeeAll,
  mode,
  month,
  year,
  fromMonth,
  toMonth,
  search,
  invalidForm,
  onAreaChange,
  onModeChange,
  onMonthChange,
  onYearChange,
  onFromMonthChange,
  onToMonthChange,
  onSearchChange,
  onResetPage,
  onSubmit,
}: {
  area: LhpAreaSelection;
  lockedArea: string | null;
  canSeeAll: boolean;
  mode: OeePeriodMode;
  month: string;
  year: string;
  fromMonth: string;
  toMonth: string;
  search: string;
  invalidForm: boolean;
  onAreaChange: (area: LhpAreaSelection) => void;
  onModeChange: (mode: OeePeriodMode) => void;
  onMonthChange: (month: string) => void;
  onYearChange: (year: string) => void;
  onFromMonthChange: (month: string) => void;
  onToMonthChange: (month: string) => void;
  onSearchChange: (search: string) => void;
  onResetPage: () => void;
  onSubmit: () => void;
}) {
  return (
    <form
      className="card-panel animate-rise overflow-hidden"
      onSubmit={(e) => {
        e.preventDefault();
        if (invalidForm) return;
        onResetPage();
        onSubmit();
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={14} className="text-slate-500" />
          <h3 className="text-sm font-bold text-slate-900">Filter Laporan</h3>
        </div>
        <p className="text-xs text-slate-500">Pilih area dan periode: bulanan atau rentang bulan.</p>
      </div>

      <div className="flex flex-col divide-y divide-slate-100">
        <section className="flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="eyebrow">Cakupan Laporan</p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Cepat:</span>
              <button
                type="button"
                className="btn btn-soft btn-compact"
                onClick={() => {
                  onModeChange("month");
                  onMonthChange(getCurrentMonth());
                  onResetPage();
                }}
              >
                Bulan ini
              </button>
              <button
                type="button"
                className="btn btn-soft btn-compact"
                onClick={() => {
                  onModeChange("range");
                  onFromMonthChange(`${year}-01`);
                  onToMonthChange(`${year}-12`);
                  onResetPage();
                }}
              >
                Sepanjang {year}
              </button>
              <label className="flex items-center gap-1.5" title="Tahun untuk tombol cepat">
                <span className="text-xs font-semibold text-slate-500">Tahun</span>
                <input
                  className="field-input w-20"
                  type="number"
                  min={2000}
                  max={2100}
                  value={year}
                  onChange={(e) => onYearChange(e.target.value)}
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="field">
              <span className="field-label">Area</span>
              <select
                className="field-input cursor-pointer disabled:cursor-not-allowed"
                disabled={Boolean(lockedArea)}
                value={area}
                onChange={(e) => {
                  onAreaChange(e.target.value as LhpAreaSelection);
                  onResetPage();
                }}
              >
                {canSeeAll ? <option value="ALL">Semua Area</option> : null}
                {LHP_AREAS.map((item) => (
                  <option key={item} value={item}>
                    {AREA_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">Jenis Periode</span>
              <select
                className="field-input cursor-pointer"
                value={mode}
                onChange={(e) => {
                  onModeChange(e.target.value as OeePeriodMode);
                  onResetPage();
                }}
              >
                <option value="month">Bulanan</option>
                <option value="range">Rentang</option>
              </select>
            </label>

            {mode === "month" ? (
              <label className="field">
                <span className="field-label">Bulan</span>
                <input
                  className="field-input"
                  type="month"
                  value={month}
                  onChange={(e) => {
                    onMonthChange(e.target.value);
                    onResetPage();
                  }}
                />
              </label>
            ) : (
              <>
                <label className="field">
                  <span className="field-label">Dari bulan</span>
                  <input
                    className="field-input"
                    type="month"
                    value={fromMonth}
                    onChange={(e) => {
                      onFromMonthChange(e.target.value);
                      onResetPage();
                    }}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Sampai bulan</span>
                  <input
                    className="field-input"
                    type="month"
                    min={fromMonth}
                    value={toMonth}
                    onChange={(e) => {
                      onToMonthChange(e.target.value);
                      onResetPage();
                    }}
                  />
                </label>
              </>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-3 p-5">
          <p className="eyebrow">Filter Mesin</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="field min-w-0 flex-1 sm:max-w-md">
              <span className="field-label">Cari mesin</span>
              <div className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  className="field-input pl-9"
                  type="search"
                  placeholder="Kata kunci nama mesin..."
                  value={search}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    onResetPage();
                  }}
                />
              </div>
            </label>
            <button type="submit" className="btn btn-primary btn-primary-size shrink-0" disabled={invalidForm}>
              Terapkan Filter
            </button>
          </div>
        </section>
      </div>
    </form>
  );
}
