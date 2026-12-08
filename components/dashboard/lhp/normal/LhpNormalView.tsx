"use client";

import {
  Calendar,
  CalendarDays,
  ClipboardList,
  Download,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { AREA_LABELS, LHP_AREAS } from "@/lib/client/config/areas";
import type { LhpArea } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { MetricCard } from "@/components/dashboard/ui/MetricCard";
import { LhpNormalTable } from "./LhpNormalTable";
import { useLhpNormalReport } from "./useLhpNormalReport";

/** Laporan LHP Normal: filter area & periode, ringkasan KPI, tabel pabrik, dan ekspor Excel. */
export function LhpNormalView() {
  const report = useLhpNormalReport();

  if (report.scope.forbidden) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Laporan LHP tidak tersedia untuk area DJG.
      </p>
    );
  }

  const summary = report.data?.summary;

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <p className="eyebrow">Laporan · Hasil Produksi</p>
          <div className="mt-2">
            <ModuleHeader
              icon={ClipboardList}
              title="LHP Normal"
              description="Laporan hasil produksi per area: shift, KODE mesin, dan efisiensi."
            />
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
          <MapPin size={12} className="text-slate-400" />
          {AREA_LABELS[report.area]}
        </span>
      </header>

      <form
        className="card-panel animate-rise overflow-hidden"
        onSubmit={(e) => {
          e.preventDefault();
          if (report.invalidRange) return;
          report.setSearch(report.searchInput);
          report.setPage(1);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={14} className="text-slate-500" />
            <h3 className="text-sm font-bold text-slate-900">Filter Laporan</h3>
          </div>
          <p className="text-xs text-slate-500">Pilih area dan rentang tanggal untuk menampilkan data.</p>
        </div>

        <div className="flex flex-col gap-5 p-5">
          <div className="flex flex-col gap-3">
            <p className="eyebrow">Cakupan Laporan</p>
            <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-3">
              <label className="field">
                <span className="field-label">Area</span>
                <select
                  className="field-input cursor-pointer disabled:cursor-not-allowed"
                  disabled={Boolean(report.scope.lockedArea)}
                  value={report.area}
                  onChange={(e) => {
                    report.setArea(e.target.value as LhpArea);
                    report.setPage(1);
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
                <span className="field-label">Dari tanggal</span>
                <div className="control w-full">
                  <Calendar size={14} className="shrink-0 text-slate-400" />
                  <input
                    type="date"
                    value={report.dateFrom}
                    onChange={(e) => {
                      report.setDateFrom(e.target.value);
                      report.setPage(1);
                    }}
                    className="control-input"
                  />
                </div>
              </label>
              <label className="field">
                <span className="field-label">Sampai tanggal</span>
                <div className="control w-full">
                  <Calendar size={14} className="shrink-0 text-slate-400" />
                  <input
                    type="date"
                    min={report.dateFrom}
                    value={report.dateTo}
                    onChange={(e) => {
                      report.setDateTo(e.target.value);
                      report.setPage(1);
                    }}
                    className="control-input"
                  />
                </div>
              </label>
            </div>
            {report.invalidRange ? (
              <p className="text-xs font-semibold text-red-600">
                Tanggal mulai harus sebelum tanggal selesai.
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4">
            <p className="eyebrow">Pencarian</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="field min-w-0 flex-1 sm:max-w-md">
                <span className="field-label">Kata kunci</span>
                <div className="relative">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    className="field-input pl-9"
                    type="search"
                    maxLength={200}
                    placeholder="Cari operator / mesin / SO / KODE..."
                    value={report.searchInput}
                    onChange={(e) => report.setSearchInput(e.target.value)}
                  />
                </div>
              </label>
              <button
                type="submit"
                className="btn btn-primary btn-primary-size shrink-0"
                disabled={report.invalidRange}
              >
                Terapkan Filter
              </button>
            </div>
          </div>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold tabular-nums text-slate-600">
          <CalendarDays size={12} className="text-slate-400" />
          {report.dateFrom || report.dateTo
            ? `${report.dateFrom || "awal"} - ${report.dateTo || "kini"}`
            : "Semua periode"}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-soft btn-default"
            disabled={report.loading}
            onClick={() => void report.load()}
          >
            <RefreshCw size={14} className={report.loading ? "animate-spin" : ""} />
            Muat Ulang
          </button>
          {report.canExport ? (
            <button
              type="button"
              className="btn btn-secondary btn-default"
              onClick={() => void report.handleExport()}
              disabled={report.exporting}
            >
              {report.exporting ? (
                <RefreshCw size={14} className="animate-spin" />
              ) : (
                <Download size={14} />
              )}
              Export Excel
            </button>
          ) : null}
        </div>
      </div>

      {report.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {report.error}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MetricCard
          title="Total Baris"
          value={summary?.total ?? 0}
          icon={<ClipboardList size={18} strokeWidth={1.75} />}
          subtitle="Seluruh lembar kerja periode ini"
        />
        <MetricCard
          title="Rata-rata Eff"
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
