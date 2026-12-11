"use client";

import { useMemo, useState } from "react";
import { Calendar, Search, X } from "lucide-react";
import { AREA_LABELS } from "@/lib/client/config/areas";
import {
  formatDateId,
  getCurrentMonth,
  getMonthDateRange,
  getQuickDateRange,
} from "@/lib/client/format/date";
import type { LhpArea } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { MetricCard } from "@/components/dashboard/ui/MetricCard";
import { ActiveFilterChips, type FilterChipItem } from "@/components/dashboard/filters/ActiveFilterChips";
import { FilterDrawer, MobileFilterTrigger } from "@/components/dashboard/filters/FilterDrawer";
import { ReportAreaPills, ReportFilterCard } from "../ReportFilterCard";
import { LhpNormalTable } from "./LhpNormalTable";
import { useLhpNormalReport } from "./useLhpNormalReport";

type NormalPreset = "today" | "7d" | "month";

const SHIFT_CHOICES: { value: number | undefined; label: string }[] = [
  { value: undefined, label: "Semua" },
  { value: 1, label: "Shift 1" },
  { value: 2, label: "Shift 2" },
  { value: 3, label: "Shift 3" },
];

export function LhpNormalView({ embedded = false }: { embedded?: boolean }) {
  const report = useLhpNormalReport();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activePreset = useMemo<NormalPreset | null>(() => {
    if (!report.dateFrom || !report.dateTo) return null;
    const today = getQuickDateRange("today");
    if (report.dateFrom === today.dateFrom && report.dateTo === today.dateTo) return "today";
    const seven = getQuickDateRange("7d");
    if (report.dateFrom === seven.dateFrom && report.dateTo === seven.dateTo) return "7d";
    const monthRange = getMonthDateRange(getCurrentMonth());
    if (report.dateFrom === monthRange.from && report.dateTo === monthRange.to) return "month";
    return null;
  }, [report.dateFrom, report.dateTo]);

  const chips = useMemo<FilterChipItem[]>(() => {
    const items: FilterChipItem[] = [];
    if (report.dateFrom || report.dateTo) {
      const label =
        report.dateFrom && report.dateTo
          ? report.dateFrom === report.dateTo
            ? formatDateId(report.dateFrom)
            : `${formatDateId(report.dateFrom)} – ${formatDateId(report.dateTo)}`
          : report.dateFrom
            ? `Dari ${formatDateId(report.dateFrom)}`
            : `Sampai ${formatDateId(report.dateTo)}`;
      items.push({
        id: "date-range",
        label: "Tanggal",
        value: label,
        onRemove: () => {
          report.setDateFrom("");
          report.setDateTo("");
          report.setPage(1);
        },
      });
    }
    if (report.shift !== undefined) {
      items.push({
        id: "shift",
        label: "Shift",
        value: `Shift ${report.shift}`,
        onRemove: () => {
          report.setShift(undefined);
          report.setPage(1);
        },
      });
    }
    if (report.search) {
      items.push({
        id: "search",
        label: "Cari",
        value: report.search,
        onRemove: report.clearSearch,
      });
    }
    return items;
  }, [report]);

  if (report.scope.forbidden) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Laporan LHP tidak tersedia untuk area DJG
      </p>
    );
  }

  const summary = report.data?.summary;
  const totalRows = report.data?.pagination.total ?? 0;

  function applyQuickPreset(preset: NormalPreset) {
    if (activePreset === preset) {
      report.setDateFrom("");
      report.setDateTo("");
      report.setPage(1);
      return;
    }
    if (preset === "month") {
      const range = getMonthDateRange(getCurrentMonth());
      report.setDateFrom(range.from);
      report.setDateTo(range.to);
    } else {
      const range = getQuickDateRange(preset);
      report.setDateFrom(range.dateFrom);
      report.setDateTo(range.dateTo);
    }
    report.setPage(1);
  }

  function renderDateFilter() {
    return (
      <div className="field">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="field-label">Rentang tanggal</span>
          <div className="tab-bar" role="group" aria-label="Preset rentang tanggal">
            {(
              [
                { id: "today", label: "Hari ini" },
                { id: "7d", label: "7 hari" },
                { id: "month", label: "Bulan ini" },
              ] as const
            ).map((preset) => {
              const isActive = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => applyQuickPreset(preset.id)}
                  className={`tab-item h-6 px-2 text-[11px] ${isActive ? "tab-item-active" : ""}`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
        <div
          className={`control w-full ${
            report.invalidRange ? "border-red-400 focus-within:border-red-600" : ""
          }`}
        >
          <Calendar size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
          <input
            type="date"
            aria-label="Dari tanggal"
            value={report.dateFrom}
            onChange={(e) => {
              report.setDateFrom(e.target.value);
              report.setPage(1);
            }}
            className="control-input text-xs tabular-nums"
          />
          <span className="control-label">s/d</span>
          <input
            type="date"
            aria-label="Sampai tanggal"
            min={report.dateFrom || undefined}
            value={report.dateTo}
            onChange={(e) => {
              report.setDateTo(e.target.value);
              report.setPage(1);
            }}
            className="control-input text-xs tabular-nums"
          />
          {report.dateFrom || report.dateTo ? (
            <button
              type="button"
              onClick={() => {
                report.setDateFrom("");
                report.setDateTo("");
                report.setPage(1);
              }}
              aria-label="Hapus rentang tanggal"
              className="shrink-0 rounded p-0.5 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
            >
              <X size={13} strokeWidth={1.75} />
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  function renderShiftFilter() {
    return (
      <div className="field">
        <span className="field-label">Shift</span>
        <div className="tab-bar" role="group" aria-label="Filter shift">
          {SHIFT_CHOICES.map((item) => {
            const isActive = report.shift === item.value;
            return (
              <button
                key={item.label}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  report.setShift(item.value);
                  report.setPage(1);
                }}
                className={`tab-item h-7 px-2.5 text-xs ${isActive ? "tab-item-active" : ""}`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <section className="flex min-w-0 flex-col gap-5">
      {!embedded ? (
        <ModuleHeader
          title="LHP Normal"
          badge={AREA_LABELS[report.area]}
          description="Laporan hasil produksi per area: shift, KODE mesin, dan efisiensi"
        />
      ) : null}

      <ReportFilterCard
        topLeft={
          <ReportAreaPills<LhpArea>
            value={report.area}
            lockedArea={report.scope.lockedArea}
            onChange={(next) => {
              report.setArea(next);
              report.setPage(1);
            }}
          />
        }
        loading={report.loading}
        exporting={report.exporting}
        canExport={report.canExport && !report.invalidRange}
        onReload={() => void report.load()}
        onExport={report.canExport ? () => void report.handleExport() : undefined}
        onSubmit={(e) => e.preventDefault()}
        errorMessage={
          report.invalidRange ? "Tanggal mulai harus sebelum atau sama dengan tanggal selesai." : null
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="control flex-1">
              <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
              <input
                className="control-input"
                type="text"
                maxLength={200}
                aria-label="Cari operator, mesin, SO, atau kode"
                placeholder="Operator, mesin, SO, atau kode"
                value={report.searchInput}
                onChange={(e) => report.setSearchInput(e.target.value)}
              />
              {report.searchInput ? (
                <button
                  type="button"
                  onClick={report.clearSearch}
                  aria-label="Bersihkan pencarian"
                  className="shrink-0 rounded p-0.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700"
                >
                  <X size={13} strokeWidth={1.75} />
                </button>
              ) : null}
            </div>
            <MobileFilterTrigger
              activeCount={report.activeFilterCount - (report.search ? 1 : 0)}
              onOpen={() => setDrawerOpen(true)}
            />
          </div>

          <div className="hidden grid-cols-12 items-end gap-4 lg:grid">
            <div className="col-span-5">{renderDateFilter()}</div>
            <div className="col-span-3">{renderShiftFilter()}</div>
            <label className="field col-span-4">
              <span className="field-label">Pencarian</span>
              <div className="control w-full">
                <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
                <input
                  className="control-input"
                  type="text"
                  maxLength={200}
                  placeholder="Operator, mesin, SO, atau kode"
                  value={report.searchInput}
                  onChange={(e) => report.setSearchInput(e.target.value)}
                />
                {report.searchInput ? (
                  <button
                    type="button"
                    onClick={report.clearSearch}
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
        title="Filter LHP Normal"
        activeCount={report.activeFilterCount}
        onClose={() => setDrawerOpen(false)}
        onReset={report.resetAllFilters}
      >
        {renderDateFilter()}
        {renderShiftFilter()}
      </FilterDrawer>

      {report.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {report.error}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MetricCard
          title="Total baris"
          value={summary?.total ?? 0}
          subtitle="Seluruh lembar kerja periode ini"
        />
        <MetricCard
          title="Rata-rata efisiensi"
          value={summary?.avgEff ?? "-"}
          unit="%"
          subtitle="Efisiensi jam produksi"
        />
      </div>

      <LhpNormalTable
        data={report.data}
        loading={report.loading}
        page={report.page}
        pageSize={report.pageSize}
        onPageChange={report.setPage}
        onPageSizeChange={report.setPageSize}
        chips={
          <ActiveFilterChips
            chips={chips}
            onResetAll={report.resetAllFilters}
            resultSummary={
              report.loading ? "Memuat..." : `${totalRows.toLocaleString("id-ID")} baris ditemukan`
            }
          />
        }
        hasActiveFilters={report.activeFilterCount > 0}
        onResetFilters={report.resetAllFilters}
      />
    </section>
  );
}
