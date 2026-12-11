"use client";

import { useState } from "react";
import { Calendar, Search, X } from "lucide-react";
import { getCurrentMonth, getCurrentYear } from "@/lib/client/format/date";
import type { LhpAreaSelection } from "@/lib/client/types";
import { FilterDrawer, MobileFilterTrigger } from "@/components/dashboard/filters/FilterDrawer";
import { ReportAreaPills, ReportFilterCard } from "../ReportFilterCard";
import type { OeePeriodMode, OeeTargetStatus } from "./useOeeReport";

export function OeeFilters({
  area,
  lockedArea,
  canSeeAll,
  mode,
  month,
  fromMonth,
  toMonth,
  searchInput,
  targetStatus,
  statusCounts,
  activeFilterCount,
  invalidForm,
  loading,
  exporting,
  canExport,
  onAreaChange,
  onModeChange,
  onMonthChange,
  onFromMonthChange,
  onToMonthChange,
  onSearchInputChange,
  onClearSearch,
  onTargetStatusChange,
  onResetAll,
  onResetPage,
  onReload,
  onExport,
}: {
  area: LhpAreaSelection;
  lockedArea: string | null;
  canSeeAll: boolean;
  mode: OeePeriodMode;
  month: string;
  fromMonth: string;
  toMonth: string;
  searchInput: string;
  targetStatus: OeeTargetStatus;
  statusCounts: { all: number; below: number; onTarget: number };
  activeFilterCount: number;
  invalidForm: boolean;
  loading?: boolean;
  exporting?: boolean;
  canExport?: boolean;
  onAreaChange: (area: LhpAreaSelection) => void;
  onModeChange: (mode: OeePeriodMode) => void;
  onMonthChange: (month: string) => void;
  onFromMonthChange: (month: string) => void;
  onToMonthChange: (month: string) => void;
  onSearchInputChange: (search: string) => void;
  onClearSearch: () => void;
  onTargetStatusChange: (status: OeeTargetStatus) => void;
  onResetAll: () => void;
  onResetPage: () => void;
  onReload?: () => void;
  onExport?: () => void;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const currentMonth = getCurrentMonth();
  const currentYear = getCurrentYear();
  const isCurrentMonthPreset = mode === "month" && month === currentMonth;
  const isCurrentYearPreset =
    mode === "range" && fromMonth === `${currentYear}-01` && toMonth === `${currentYear}-12`;

  function renderPeriodFilter() {
    return (
      <div className="field">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="field-label">
            {mode === "month" ? "Bulan laporan" : "Rentang bulan"}
          </span>
          <div className="tab-bar" role="group" aria-label="Preset periode OEE">
            <button
              type="button"
              aria-pressed={isCurrentMonthPreset}
              onClick={() => {
                onModeChange("month");
                onMonthChange(currentMonth);
                onResetPage();
              }}
              className={`tab-item h-6 px-2 text-[11px] ${
                isCurrentMonthPreset ? "tab-item-active" : ""
              }`}
            >
              Bulan ini
            </button>
            <button
              type="button"
              aria-pressed={isCurrentYearPreset}
              onClick={() => {
                onModeChange("range");
                onFromMonthChange(`${currentYear}-01`);
                onToMonthChange(`${currentYear}-12`);
                onResetPage();
              }}
              className={`tab-item h-6 px-2 text-[11px] ${
                isCurrentYearPreset ? "tab-item-active" : ""
              }`}
            >
              Tahun {currentYear}
            </button>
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
          <div
            className={`control w-full ${
              invalidForm ? "border-red-400 focus-within:border-red-600" : ""
            }`}
          >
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
              min={fromMonth || undefined}
              value={toMonth}
              onChange={(e) => {
                onToMonthChange(e.target.value);
                onResetPage();
              }}
            />
          </div>
        )}
      </div>
    );
  }

  function renderStatusFilter() {
    const choices: { id: OeeTargetStatus; label: string; count: number }[] = [
      { id: "all", label: "Semua", count: statusCounts.all },
      { id: "below", label: "Di bawah target", count: statusCounts.below },
      { id: "on-target", label: "Memenuhi target", count: statusCounts.onTarget },
    ];
    return (
      <div className="field">
        <span className="field-label">Status target OEE</span>
        <div className="tab-bar" role="group" aria-label="Filter status target OEE">
          {choices.map((item) => {
            const active = targetStatus === item.id;
            const disabled = item.id !== "all" && item.count === 0 && !active;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                onClick={() => {
                  onTargetStatusChange(item.id);
                  onResetPage();
                }}
                className={`tab-item h-7 gap-1.5 px-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-40 ${
                  active ? "tab-item-active" : ""
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-neutral-400">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <>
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
        canExport={canExport && !invalidForm}
        onReload={onReload}
        onExport={onExport}
        onSubmit={(e) => e.preventDefault()}
        errorMessage={invalidForm ? "Rentang bulan tidak valid (bulan mulai harus sebelum bulan selesai)." : null}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="control flex-1">
              <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
              <input
                className="control-input"
                type="text"
                aria-label="Cari mesin"
                placeholder="Cari nama mesin..."
                value={searchInput}
                onChange={(e) => onSearchInputChange(e.target.value)}
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={onClearSearch}
                  aria-label="Bersihkan pencarian"
                  className="shrink-0 rounded p-0.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700"
                >
                  <X size={13} strokeWidth={1.75} />
                </button>
              ) : null}
            </div>
            <MobileFilterTrigger
              activeCount={Math.max(0, activeFilterCount - (searchInput.trim() ? 1 : 0))}
              onOpen={() => setDrawerOpen(true)}
            />
          </div>

          <div className="hidden grid-cols-12 items-end gap-4 lg:grid">
            <div className="col-span-4">{renderPeriodFilter()}</div>
            <div className="col-span-5">{renderStatusFilter()}</div>
            <label className="field col-span-3">
              <span className="field-label">Cari mesin</span>
              <div className="control w-full">
                <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
                <input
                  className="control-input"
                  type="text"
                  placeholder="Nama mesin"
                  value={searchInput}
                  onChange={(e) => onSearchInputChange(e.target.value)}
                />
                {searchInput ? (
                  <button
                    type="button"
                    onClick={onClearSearch}
                    aria-label="Bersihkan pencarian"
                    className="shrink-0 rounded p-0.5 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
                  >
                    <X size={13} strokeWidth={1.75} />
                  </button>
                ) : null}
              </div>
            </label>
          </div>
        </div>
      </ReportFilterCard>

      <FilterDrawer
        open={drawerOpen}
        title="Filter Laporan OEE"
        activeCount={activeFilterCount}
        onClose={() => setDrawerOpen(false)}
        onReset={onResetAll}
      >
        {renderPeriodFilter()}
        {renderStatusFilter()}
      </FilterDrawer>
    </>
  );
}
