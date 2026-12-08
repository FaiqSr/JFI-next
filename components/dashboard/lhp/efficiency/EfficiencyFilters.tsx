"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import { AREA_LABELS, LHP_AREAS } from "@/lib/client/config/areas";
import { getMonthDateRange } from "@/lib/client/format/date";
import type { LhpArea } from "@/lib/client/types";

export function EfficiencyFilters({
  entity,
  recap,
  hasSelection,
  lockedArea,
  area,
  month,
  dateFrom,
  dateTo,
  searchInput,
  detailInput,
  invalidRange,
  onAreaChange,
  onMonthChange,
  onDateFromChange,
  onDateToChange,
  onSearchInputChange,
  onDetailInputChange,
  onApplyMainFilter,
  onApplyDetailSearch,
  onResetPage,
}: {
  entity: "machine" | "operator";
  recap: boolean;
  hasSelection: boolean;
  lockedArea: LhpArea | null;
  area: LhpArea;
  month: string;
  dateFrom: string;
  dateTo: string;
  searchInput: string;
  detailInput: string;
  invalidRange: boolean;
  onAreaChange: (area: LhpArea) => void;
  onMonthChange: (month: string) => void;
  onDateFromChange: (dateFrom: string) => void;
  onDateToChange: (dateTo: string) => void;
  onSearchInputChange: (value: string) => void;
  onDetailInputChange: (value: string) => void;
  onApplyMainFilter: () => void;
  onApplyDetailSearch: () => void;
  onResetPage: () => void;
}) {
  const entityLabel = entity === "machine" ? "Mesin" : "Operator";

  if (hasSelection) {
    return (
      <form
        className="card-panel flex flex-wrap items-end gap-3 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          onApplyDetailSearch();
        }}
      >
        <label className="field min-w-40 flex-1">
          <span className="field-label">Cari tanggal</span>
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              className="field-input pl-9"
              type="search"
              placeholder="17/09/2026"
              maxLength={200}
              value={detailInput}
              onChange={(e) => onDetailInputChange(e.target.value)}
            />
          </div>
        </label>
        <button type="submit" className="btn btn-primary btn-default">
          Cari
        </button>
      </form>
    );
  }

  return (
    <form
      className="card-panel animate-rise overflow-hidden"
      onSubmit={(e) => {
        e.preventDefault();
        if (recap ? !month : invalidRange) return;
        onApplyMainFilter();
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={14} className="text-slate-500" />
          <h3 className="text-sm font-bold text-slate-900">Filter Laporan</h3>
        </div>
        <p className="text-xs text-slate-500">
          {recap
            ? "Pilih area dan bulan untuk menampilkan rekap."
            : "Pilih area dan rentang tanggal untuk menampilkan data."}
        </p>
      </div>

      <div className="flex flex-col gap-5 p-5">
        <div className="flex flex-col gap-3">
          <p className="eyebrow">Cakupan Laporan</p>
          <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="field">
              <span className="field-label">Area</span>
              <select
                className="field-input cursor-pointer disabled:cursor-not-allowed"
                disabled={Boolean(lockedArea)}
                value={area}
                onChange={(e) => {
                  onAreaChange(e.target.value as LhpArea);
                  onResetPage();
                }}
              >
                {LHP_AREAS.map((item) => (
                  <option key={item} value={item}>
                    {AREA_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">Bulan</span>
              <input
                className="field-input"
                type="month"
                value={month}
                onChange={(e) => {
                  const nextMonth = e.target.value;
                  onMonthChange(nextMonth);
                  const range = getMonthDateRange(nextMonth);
                  onDateFromChange(range.from);
                  onDateToChange(range.to);
                  onResetPage();
                }}
              />
            </label>

            {!recap ? (
              <>
                <label className="field">
                  <span className="field-label">Dari tanggal</span>
                  <input
                    className="field-input"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => {
                      onDateFromChange(e.target.value);
                      onResetPage();
                    }}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Sampai tanggal</span>
                  <input
                    className="field-input"
                    type="date"
                    min={dateFrom}
                    value={dateTo}
                    onChange={(e) => {
                      onDateToChange(e.target.value);
                      onResetPage();
                    }}
                  />
                </label>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4">
          <p className="eyebrow">Pencarian</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="field min-w-0 flex-1 sm:max-w-md">
              <span className="field-label">
                Cari {entityLabel.toLowerCase()}
                {entity === "operator" ? " / mesin" : ""}
              </span>
              <div className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  className="field-input pl-9"
                  type="search"
                  maxLength={200}
                  placeholder={`Kata kunci nama ${entityLabel.toLowerCase()}...`}
                  value={searchInput}
                  onChange={(e) => onSearchInputChange(e.target.value)}
                />
              </div>
            </label>
            <button
              type="submit"
              className="btn btn-primary btn-primary-size shrink-0"
              disabled={recap ? !month : invalidRange}
            >
              Terapkan Filter
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
