"use client";

import { Calendar, Search, X } from "lucide-react";
import { getCurrentMonth } from "@/lib/client/format/date";
import type { LhpAreaSelection } from "@/lib/client/types";
import { ReportAreaPills, ReportFilterCard } from "../ReportFilterCard";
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
  loading,
  exporting,
  canExport,
  onAreaChange,
  onModeChange,
  onMonthChange,
  onYearChange,
  onFromMonthChange,
  onToMonthChange,
  onSearchChange,
  onResetPage,
  onSubmit,
  onReload,
  onExport,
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
  loading?: boolean;
  exporting?: boolean;
  canExport?: boolean;
  onAreaChange: (area: LhpAreaSelection) => void;
  onModeChange: (mode: OeePeriodMode) => void;
  onMonthChange: (month: string) => void;
  onYearChange: (year: string) => void;
  onFromMonthChange: (month: string) => void;
  onToMonthChange: (month: string) => void;
  onSearchChange: (search: string) => void;
  onResetPage: () => void;
  onSubmit: () => void;
  onReload?: () => void;
  onExport?: () => void;
}) {
  return (
    <ReportFilterCard
      topLeft={
        <>
          <ReportAreaPills<LhpAreaSelection>
            value={area}
            lockedArea={lockedArea}
            includeAll={canSeeAll}
            onChange={(next) => {
              onAreaChange(next);
              onResetPage();
            }}
          />

          <div className="hidden h-4 w-px bg-neutral-200 sm:block" aria-hidden="true" />

          <div className="tab-bar" role="group" aria-label="Mode periode OEE">
            <button
              type="button"
              aria-pressed={mode === "month"}
              onClick={() => {
                onModeChange("month");
                onResetPage();
              }}
              className={`tab-item h-7 px-2.5 text-xs ${mode === "month" ? "tab-item-active" : ""}`}
            >
              Bulanan
            </button>
            <button
              type="button"
              aria-pressed={mode === "range"}
              onClick={() => {
                onModeChange("range");
                onResetPage();
              }}
              className={`tab-item h-7 px-2.5 text-xs ${mode === "range" ? "tab-item-active" : ""}`}
            >
              Rentang bulan
            </button>
          </div>
        </>
      }
      loading={loading}
      exporting={exporting}
      canExport={canExport}
      onReload={onReload}
      onExport={onExport}
      onSubmit={(e) => {
        e.preventDefault();
        if (invalidForm) return;
        onResetPage();
        onSubmit();
      }}
      errorMessage={invalidForm ? "Rentang bulan tidak valid" : null}
    >
      <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-12">
        <div className="field md:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="field-label">
              {mode === "month" ? "Bulan laporan" : "Rentang bulan"}
            </span>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  onModeChange("month");
                  onMonthChange(getCurrentMonth());
                  onResetPage();
                }}
                className="text-neutral-500 transition-colors hover:text-neutral-900"
              >
                Bulan ini
              </button>
              <span className="text-neutral-300">·</span>
              <button
                type="button"
                onClick={() => {
                  onModeChange("range");
                  onFromMonthChange(`${year}-01`);
                  onToMonthChange(`${year}-12`);
                  onResetPage();
                }}
                className="text-neutral-500 transition-colors hover:text-neutral-900"
              >
                Sepanjang {year}
              </button>
              <input
                aria-label="Tahun preset"
                className="w-14 rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-center font-mono text-[11px] tabular-nums text-neutral-700 outline-none focus:border-neutral-900"
                type="number"
                min={2000}
                max={2100}
                value={year}
                onChange={(e) => onYearChange(e.target.value)}
              />
            </div>
          </div>

          {mode === "month" ? (
            <div className="control w-full">
              <Calendar size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
              <input
                aria-label="Bulan"
                className="control-input text-xs tabular-nums"
                type="month"
                value={month}
                onChange={(e) => {
                  onMonthChange(e.target.value);
                  onResetPage();
                }}
              />
            </div>
          ) : (
            <div className="control w-full">
              <Calendar size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
              <input
                aria-label="Dari bulan"
                className="control-input text-xs tabular-nums"
                type="month"
                value={fromMonth}
                onChange={(e) => {
                  onFromMonthChange(e.target.value);
                  onResetPage();
                }}
              />
              <span className="control-label">s/d</span>
              <input
                aria-label="Sampai bulan"
                className="control-input text-xs tabular-nums"
                type="month"
                min={fromMonth}
                value={toMonth}
                onChange={(e) => {
                  onToMonthChange(e.target.value);
                  onResetPage();
                }}
              />
            </div>
          )}
        </div>

        <label className="field md:col-span-5">
          <span className="field-label">Cari mesin</span>
          <div className="control w-full">
            <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
            <input
              className="control-input"
              type="text"
              placeholder="Nama mesin"
              value={search}
              onChange={(e) => {
                onSearchChange(e.target.value);
                onResetPage();
              }}
            />
            {search ? (
              <button
                type="button"
                onClick={() => {
                  onSearchChange("");
                  onResetPage();
                }}
                aria-label="Bersihkan pencarian"
                className="shrink-0 rounded p-0.5 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
              >
                <X size={13} strokeWidth={1.5} />
              </button>
            ) : null}
          </div>
        </label>

        <div className="md:col-span-2">
          <button type="submit" className="btn btn-primary btn-default w-full" disabled={invalidForm}>
            Terapkan
          </button>
        </div>
      </div>
    </ReportFilterCard>
  );
}
