"use client";

import { ArrowLeft, Calendar, Search, X } from "lucide-react";
import { getMonthDateRange } from "@/lib/client/format/date";
import type { LhpArea } from "@/lib/client/types";
import { ReportAreaPills, ReportFilterCard } from "../ReportFilterCard";

export function EfficiencyFilters({
  entity,
  recap,
  hasSelection,
  selectionName,
  lockedArea,
  area,
  month,
  dateFrom,
  dateTo,
  searchInput,
  detailInput,
  invalidRange,
  loading,
  exporting,
  canExport,
  onEntityChange,
  onRecapChange,
  onCloseDetail,
  onAreaChange,
  onMonthChange,
  onDateFromChange,
  onDateToChange,
  onSearchInputChange,
  onDetailInputChange,
  onApplyMainFilter,
  onApplyDetailSearch,
  onResetPage,
  onReload,
  onExport,
}: {
  entity: "machine" | "operator";
  recap: boolean;
  hasSelection: boolean;
  selectionName?: string;
  lockedArea: LhpArea | null;
  area: LhpArea;
  month: string;
  dateFrom: string;
  dateTo: string;
  searchInput: string;
  detailInput: string;
  invalidRange: boolean;
  loading?: boolean;
  exporting?: boolean;
  canExport?: boolean;
  onEntityChange?: (entity: "machine" | "operator") => void;
  onRecapChange?: (recap: boolean) => void;
  onCloseDetail?: () => void;
  onAreaChange: (area: LhpArea) => void;
  onMonthChange: (month: string) => void;
  onDateFromChange: (dateFrom: string) => void;
  onDateToChange: (dateTo: string) => void;
  onSearchInputChange: (value: string) => void;
  onDetailInputChange: (value: string) => void;
  onApplyMainFilter: () => void;
  onApplyDetailSearch: () => void;
  onResetPage: () => void;
  onReload?: () => void;
  onExport?: () => void;
}) {
  const entityLabel = entity === "machine" ? "mesin" : "operator";

  if (hasSelection) {
    return (
      <ReportFilterCard
        topLeft={
          <div className="flex flex-wrap items-center gap-2.5">
            {onCloseDetail ? (
              <button
                type="button"
                className="btn btn-secondary btn-compact"
                onClick={onCloseDetail}
              >
                <ArrowLeft size={13} strokeWidth={1.5} />
                Kembali ke {recap ? "rekap" : "daftar"}
              </button>
            ) : null}
            <span className="stamp-tag">Rincian</span>
            <span className="text-sm font-medium text-neutral-900">{selectionName}</span>
          </div>
        }
        loading={loading}
        exporting={exporting}
        canExport={canExport}
        onReload={onReload}
        onExport={onExport}
        onSubmit={(e) => {
          e.preventDefault();
          onApplyDetailSearch();
        }}
      >
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-12">
          <label className="field md:col-span-5">
            <span className="field-label">Cari tanggal</span>
            <div className="control w-full">
              <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
              <input
                className="control-input"
                type="text"
                placeholder="Contoh: 17/09/2026"
                maxLength={200}
                value={detailInput}
                onChange={(e) => onDetailInputChange(e.target.value)}
              />
              {detailInput ? (
                <button
                  type="button"
                  onClick={() => onDetailInputChange("")}
                  aria-label="Bersihkan pencarian"
                  className="shrink-0 rounded p-0.5 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
                >
                  <X size={13} strokeWidth={1.5} />
                </button>
              ) : null}
            </div>
          </label>
          <div className="md:col-span-2">
            <button type="submit" className="btn btn-primary btn-default w-full">
              Cari
            </button>
          </div>
        </div>
      </ReportFilterCard>
    );
  }

  return (
    <ReportFilterCard
      topLeft={
        <>
          <ReportAreaPills<LhpArea>
            value={area}
            lockedArea={lockedArea}
            onChange={(next) => {
              onAreaChange(next);
              onResetPage();
            }}
          />

          {onEntityChange ? (
            <>
              <div className="hidden h-4 w-px bg-neutral-200 sm:block" aria-hidden="true" />
              <div className="tab-bar" role="group" aria-label="Objek efisiensi">
                <button
                  type="button"
                  aria-pressed={entity === "machine"}
                  onClick={() => onEntityChange("machine")}
                  className={`tab-item h-7 px-2.5 text-xs ${entity === "machine" ? "tab-item-active" : ""}`}
                >
                  Mesin
                </button>
                <button
                  type="button"
                  aria-pressed={entity === "operator"}
                  onClick={() => onEntityChange("operator")}
                  className={`tab-item h-7 px-2.5 text-xs ${entity === "operator" ? "tab-item-active" : ""}`}
                >
                  Operator
                </button>
              </div>
            </>
          ) : null}

          {onRecapChange ? (
            <div className="tab-bar" role="group" aria-label="Mode periode efisiensi">
              <button
                type="button"
                aria-pressed={!recap}
                onClick={() => onRecapChange(false)}
                className={`tab-item h-7 px-2.5 text-xs ${!recap ? "tab-item-active" : ""}`}
              >
                Harian
              </button>
              <button
                type="button"
                aria-pressed={recap}
                onClick={() => onRecapChange(true)}
                className={`tab-item h-7 px-2.5 text-xs ${recap ? "tab-item-active" : ""}`}
              >
                Rekap bulanan
              </button>
            </div>
          ) : null}
        </>
      }
      loading={loading}
      exporting={exporting}
      canExport={canExport}
      onReload={onReload}
      onExport={onExport}
      onSubmit={(e) => {
        e.preventDefault();
        if (recap ? !month : invalidRange) return;
        onApplyMainFilter();
      }}
      errorMessage={
        !recap && invalidRange ? "Tanggal mulai harus sebelum tanggal selesai" : null
      }
    >
      <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-12">
        <label className={`field ${recap ? "md:col-span-3" : "md:col-span-2"}`}>
          <span className="field-label">{recap ? "Bulan rekap" : "Isi bulan"}</span>
          <div className="control w-full">
            <Calendar size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
            <input
              aria-label="Bulan"
              className="control-input text-xs tabular-nums"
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
          </div>
        </label>

        {!recap ? (
          <div className="field md:col-span-4">
            <span className="field-label">Rentang tanggal</span>
            <div className="control w-full">
              <input
                aria-label="Dari tanggal"
                className="control-input text-xs tabular-nums"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  onDateFromChange(e.target.value);
                  onResetPage();
                }}
              />
              <span className="control-label">s/d</span>
              <input
                aria-label="Sampai tanggal"
                className="control-input text-xs tabular-nums"
                type="date"
                min={dateFrom}
                value={dateTo}
                onChange={(e) => {
                  onDateToChange(e.target.value);
                  onResetPage();
                }}
              />
            </div>
          </div>
        ) : null}

        <label className={`field ${recap ? "md:col-span-7" : "md:col-span-4"}`}>
          <span className="field-label">
            Cari {entityLabel}
            {entity === "operator" ? " / mesin" : ""}
          </span>
          <div className="control w-full">
            <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
            <input
              className="control-input"
              type="text"
              maxLength={200}
              placeholder={`Nama ${entityLabel}${entity === "operator" ? " atau mesin" : ""}`}
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => onSearchInputChange("")}
                aria-label="Bersihkan pencarian"
                className="shrink-0 rounded p-0.5 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
              >
                <X size={13} strokeWidth={1.5} />
              </button>
            ) : null}
          </div>
        </label>

        <div className="md:col-span-2">
          <button
            type="submit"
            className="btn btn-primary btn-default w-full"
            disabled={recap ? !month : invalidRange}
          >
            Terapkan
          </button>
        </div>
      </div>
    </ReportFilterCard>
  );
}
