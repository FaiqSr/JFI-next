"use client";

import { ArrowLeft, BarChart3, CalendarDays, Download, MapPin, RefreshCw } from "lucide-react";
import { AREA_LABELS } from "@/lib/client/config/areas";
import { formatDateId } from "@/lib/client/format/date";
import { formatNumber } from "@/lib/client/format/number";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { EfficiencyFilters } from "./EfficiencyFilters";
import { EfficiencyTable } from "./EfficiencyTable";
import { useEfficiencyReport } from "./useEfficiencyReport";

/** Laporan efisiensi / rekap LHP: filter periode, tabel metrik, drill-down harian, dan ekspor Excel. */
export function LhpEfficiencyView({
  entity,
  recap = false,
}: {
  entity: "machine" | "operator";
  recap?: boolean;
}) {
  const reportState = useEfficiencyReport({ entity, recap });
  const entityLabel = entity === "machine" ? "Mesin" : "Operator";

  if (reportState.scope.forbidden) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Laporan LHP tidak tersedia untuk area DJG.
      </p>
    );
  }

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <p className="eyebrow">Laporan · Efisiensi {entityLabel}</p>
          <div className="mt-2">
            <ModuleHeader
              icon={BarChart3}
              title={
                reportState.selection
                  ? `Efisiensi ${entityLabel}: ${reportState.selection.name}`
                  : `${recap ? "Rekap " : ""}Efisiensi ${entityLabel}`
              }
              description={
                reportState.isHours
                  ? "Rekap satu bulan penuh. Semua kolom waktu dalam jam dan mengikuti area serta bulan yang dipilih."
                  : "Tanggal berdasarkan waktu input (created_at). Kolom waktu termasuk Jam Produksi dalam menit."
              }
            />
          </div>
        </div>

        {reportState.selection ? (
          <button type="button" className="btn btn-secondary btn-default" onClick={reportState.closeDetail}>
            <ArrowLeft size={14} />
            Kembali ke {recap ? "Rekap" : "Daftar"}
          </button>
        ) : null}
      </header>

      <EfficiencyFilters
        entity={entity}
        recap={recap}
        hasSelection={Boolean(reportState.selection)}
        lockedArea={reportState.scope.lockedArea}
        area={reportState.area}
        month={reportState.month}
        dateFrom={reportState.dateFrom}
        dateTo={reportState.dateTo}
        searchInput={reportState.searchInput}
        detailInput={reportState.detailInput}
        invalidRange={reportState.invalidRange}
        onAreaChange={reportState.setArea}
        onMonthChange={reportState.setMonth}
        onDateFromChange={reportState.setDateFrom}
        onDateToChange={reportState.setDateTo}
        onSearchInputChange={reportState.setSearchInput}
        onDetailInputChange={reportState.setDetailInput}
        onApplyMainFilter={() => {
          reportState.setSearch(reportState.searchInput);
          reportState.setPage(1);
          void reportState.load();
        }}
        onApplyDetailSearch={() => {
          reportState.setDetailSearch(reportState.detailInput);
          reportState.setPage(1);
          void reportState.load();
        }}
        onResetPage={() => reportState.setPage(1)}
      />

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
            <MapPin size={12} className="text-slate-400" />
            {AREA_LABELS[reportState.area]}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold tabular-nums text-slate-600">
            <CalendarDays size={12} className="text-slate-400" />
            {recap
              ? reportState.month
              : `${formatDateId(reportState.dateFrom)} - ${formatDateId(reportState.dateTo)}`}
          </span>
          <span className="text-xs text-slate-400">
            {reportState.selection
              ? "Rincian harian"
              : recap
                ? "Rekap bulanan"
                : "Ringkasan periode"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-soft btn-default"
            disabled={reportState.loading}
            onClick={() => void reportState.load()}
          >
            <RefreshCw size={14} className={reportState.loading ? "animate-spin" : ""} />
            Muat Ulang
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-default"
            onClick={reportState.handleExport}
            disabled={reportState.loading || reportState.exporting || !reportState.report}
          >
            {reportState.exporting ? (
              <RefreshCw size={14} className="animate-spin" />
            ) : (
              <Download size={14} />
            )}
            Export Excel
          </button>
        </div>
      </div>

      {reportState.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {reportState.error}
        </p>
      ) : null}

      <EfficiencyTable
        entity={entity}
        recap={recap}
        isHours={reportState.isHours}
        hasSelection={Boolean(reportState.selection)}
        selectionName={reportState.selection?.name}
        columns={reportState.columns}
        report={reportState.report}
        loading={reportState.loading}
        page={reportState.page}
        pageSize={reportState.pageSize}
        onPageChange={reportState.setPage}
        onPageSizeChange={reportState.setPageSize}
        onSelectEntity={reportState.openDetail}
      />

      {reportState.report && reportState.selection ? (
        <dl className="card-panel animate-rise grid grid-cols-2 gap-4 p-5 sm:max-w-md">
          {entity === "machine" ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Jumlah Operator</dt>
              <dd className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                {formatNumber(reportState.report.summary.operatorCount)}
              </dd>
            </div>
          ) : null}
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Hari Kerja</dt>
            <dd className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
              {formatNumber(reportState.report.summary.workDays)}
              <span className="ml-1 text-sm font-semibold text-slate-500">hari</span>
            </dd>
          </div>
        </dl>
      ) : null}
    </section>
  );
}
