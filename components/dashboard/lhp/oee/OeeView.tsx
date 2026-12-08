"use client";

import { Activity, CalendarDays, Download, Gauge, MapPin, RefreshCw, Target } from "lucide-react";
import { formatDateId } from "@/lib/client/format/date";
import { formatNumber, formatPercent } from "@/lib/client/format/number";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { MetricCard } from "@/components/dashboard/ui/MetricCard";
import { OeeFilters } from "./OeeFilters";
import { OeeTable } from "./OeeTable";
import { useOeeReport } from "./useOeeReport";

/** Laporan OEE per mesin: filter periode, KPI ringkas, tabel metrik, dan ekspor Excel. */
export function OeeView() {
  const oee = useOeeReport();

  if (oee.scope.forbidden) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Laporan OEE tidak tersedia untuk area DJG.
      </p>
    );
  }

  const summary = oee.report?.summary;

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <header className="min-w-0">
        <p className="eyebrow">Laporan · OEE</p>
        <div className="mt-2">
          <ModuleHeader
            icon={Gauge}
            title="Laporan OEE"
            description="Rekap OEE per mesin. Availability = Operating Time / Loading Time; Performance memakai Standard Cycle Time × total produksi; Quality = produk baik / total produksi."
          />
        </div>
      </header>

      <OeeFilters
        area={oee.area}
        lockedArea={oee.scope.lockedArea}
        canSeeAll={oee.scope.canSeeAll}
        mode={oee.mode}
        month={oee.month}
        year={oee.year}
        fromMonth={oee.fromMonth}
        toMonth={oee.toMonth}
        search={oee.search}
        invalidForm={oee.invalidForm}
        onAreaChange={oee.setArea}
        onModeChange={oee.setMode}
        onMonthChange={oee.setMonth}
        onYearChange={oee.setYear}
        onFromMonthChange={oee.setFromMonth}
        onToMonthChange={oee.setToMonth}
        onSearchChange={oee.setSearch}
        onResetPage={() => oee.setPage(1)}
        onSubmit={() => void oee.load()}
      />

      {summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard title="Availability" value={formatPercent(summary.availability)} icon={<Activity size={16} />} />
          <MetricCard title="Performance" value={formatPercent(summary.performance)} icon={<Gauge size={16} />} />
          <MetricCard title="Quality" value={formatPercent(summary.quality)} icon={<Target size={16} />} />
          <MetricCard title="OEE" value={formatPercent(summary.oee)} icon={<Activity size={16} />} />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
            <MapPin size={12} className="text-slate-400" />
            {oee.areaLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold tabular-nums text-slate-600">
            <CalendarDays size={12} className="text-slate-400" />
            {`${formatDateId(oee.dateRange.from)} - ${formatDateId(oee.dateRange.to)}`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-soft btn-default" disabled={oee.loading} onClick={() => void oee.load()}>
            <RefreshCw size={14} className={oee.loading ? "animate-spin" : ""} />
            Muat Ulang
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-default"
            onClick={oee.handleExport}
            disabled={oee.loading || oee.exporting || !oee.report}
          >
            {oee.exporting ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
            Export Excel
          </button>
        </div>
      </div>

      {oee.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {oee.error}
        </p>
      ) : null}

      {oee.report && (!oee.report.complete || oee.report.warnings.length > 0) ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <p className="font-bold">Perhatian</p>
          <ul className="mt-1 list-inside list-disc">
            {!oee.report.complete ? (
              <li>
                Sumber dipotong pada batas scan {formatNumber(oee.report.scanCap, 0)} baris; hasil mungkin tidak lengkap.
              </li>
            ) : null}
            {oee.report.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <OeeTable
        loading={oee.loading}
        rows={oee.rows}
        pageRows={oee.pageRows}
        summary={summary}
        average={oee.average}
        loadingMinutesPerShift={oee.report?.loadingMinutesPerShift ?? 455}
        page={oee.page}
        pageSize={oee.pageSize}
        totalPages={oee.totalPages}
        onPageChange={oee.setPage}
        onPageSizeChange={oee.setPageSize}
      />
    </section>
  );
}
