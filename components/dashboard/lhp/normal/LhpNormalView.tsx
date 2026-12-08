"use client";

import { Calendar, Search, X } from "lucide-react";
import { AREA_LABELS } from "@/lib/client/config/areas";
import { getCurrentMonth, getMonthDateRange, getQuickDateRange } from "@/lib/client/format/date";
import type { LhpArea } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { MetricCard } from "@/components/dashboard/ui/MetricCard";
import { ReportAreaPills, ReportFilterCard } from "../ReportFilterCard";
import { LhpNormalTable } from "./LhpNormalTable";
import { useLhpNormalReport } from "./useLhpNormalReport";

export function LhpNormalView({ embedded = false }: { embedded?: boolean }) {
  const report = useLhpNormalReport();

  if (report.scope.forbidden) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Laporan LHP tidak tersedia untuk area DJG
      </p>
    );
  }

  const summary = report.data?.summary;

  function applyQuickPreset(preset: "today" | "7d" | "month") {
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
        canExport={report.canExport}
        onReload={() => void report.load()}
        onExport={report.canExport ? () => void report.handleExport() : undefined}
        onSubmit={(e) => {
          e.preventDefault();
          if (report.invalidRange) return;
          report.setSearch(report.searchInput);
          report.setPage(1);
        }}
        errorMessage={report.invalidRange ? "Tanggal mulai harus sebelum tanggal selesai" : null}
      >
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-12">
          <div className="field md:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <span className="field-label">Rentang tanggal</span>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => applyQuickPreset("today")}
                  className="text-neutral-500 transition-colors hover:text-neutral-900"
                >
                  Hari ini
                </button>
                <span className="text-neutral-300">·</span>
                <button
                  type="button"
                  onClick={() => applyQuickPreset("7d")}
                  className="text-neutral-500 transition-colors hover:text-neutral-900"
                >
                  7 hari
                </button>
                <span className="text-neutral-300">·</span>
                <button
                  type="button"
                  onClick={() => applyQuickPreset("month")}
                  className="text-neutral-500 transition-colors hover:text-neutral-900"
                >
                  Bulan ini
                </button>
              </div>
            </div>
            <div className="control w-full">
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
                min={report.dateFrom}
                value={report.dateTo}
                onChange={(e) => {
                  report.setDateTo(e.target.value);
                  report.setPage(1);
                }}
                className="control-input text-xs tabular-nums"
              />
            </div>
          </div>

          <label className="field md:col-span-5">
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
                  onClick={() => {
                    report.setSearchInput("");
                    report.setSearch("");
                    report.setPage(1);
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
            <button
              type="submit"
              className="btn btn-primary btn-default w-full"
              disabled={report.invalidRange}
            >
              Terapkan
            </button>
          </div>
        </div>
      </ReportFilterCard>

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
      />
    </section>
  );
}
