"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Table2,
} from "lucide-react";
import * as XLSX from "xlsx";
import { useSession } from "@/lib/client/auth/session";
import { getEfficiency } from "@/lib/client/api";
import { AREA_LABELS, allowedAreas, LHP_AREAS } from "@/lib/client/config/areas";
import type { EfficiencyMetrics, EfficiencyResponse, LhpArea } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/ModuleHeader";

type Column = { key: keyof EfficiencyMetrics; label: string; time?: boolean; percent?: boolean };
type View = "entities" | "daily" | "recap";

const STOP_COLUMNS: Column[] = (["a", "b", "c", "d", "e", "f"] as const).map((key) => ({
  key,
  label: key.toUpperCase(),
  time: true,
}));

function fmt(value: number | null | undefined, digits = 2): string {
  return value == null || !Number.isFinite(value)
    ? "-"
    : value.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function dateLabel(date: string | null | undefined): string {
  return date ? date.split("-").reverse().join("/") : "-";
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

/** Efficiency / recap report: filters, monthly hours or daily minutes, drill-down. */
export function LhpEfficiencyView({
  entity,
  recap = false,
}: {
  entity: "machine" | "operator";
  recap?: boolean;
}) {
  const { user } = useSession();
  const unrestricted = Boolean(user?.permissions?.includes("*")) || user?.role_name === "ADMIN";
  const lhpAreas = allowedAreas(user).filter((code): code is LhpArea =>
    (LHP_AREAS as readonly string[]).includes(code),
  );
  const lockedArea = !unrestricted && lhpAreas.length === 1 ? lhpAreas[0] : null;
  const forbidden = !unrestricted && lhpAreas.length === 0 && allowedAreas(user).length > 0;

  const [area, setArea] = useState<LhpArea>(lockedArea ?? "RING_1");
  const [month, setMonth] = useState(currentMonth());
  const [dateFrom, setDateFrom] = useState(() => monthRange(currentMonth()).from);
  const [dateTo, setDateTo] = useState(() => monthRange(currentMonth()).to);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selection, setSelection] = useState<{ entityKey: string; name: string } | null>(null);
  const [detailInput, setDetailInput] = useState("");
  const [detailSearch, setDetailSearch] = useState("");
  const [report, setReport] = useState<EfficiencyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const view: View = selection ? "daily" : recap ? "recap" : "entities";
  const isHours = view === "recap";
  const name = entity === "machine" ? "Mesin" : "Operator";
  const invalidRange = !dateFrom || !dateTo || dateFrom > dateTo;

  const load = useCallback(async () => {
    if (forbidden) return;
    setLoading(true);
    setError(null);
    try {
      const params: Parameters<typeof getEfficiency>[0] = {
        view,
        entity,
        area,
        page,
        pageSize,
        search: selection ? detailSearch || undefined : search || undefined,
      };
      if (recap || view === "recap") params.month = month;
      else {
        params.dateFrom = dateFrom;
        params.dateTo = dateTo;
      }
      if (selection) params.entityKey = selection.entityKey;
      setReport(await getEfficiency(params));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat laporan efisiensi.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [view, entity, area, month, dateFrom, dateTo, search, detailSearch, page, pageSize, selection, recap, forbidden]);

  useEffect(() => {
    if (forbidden) return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, forbidden]);

  const columns: Column[] = useMemo(() => {
    const list: Column[] = [];
    if (!isHours) list.push({ key: "workMinutes", label: "Menit Kerja", time: true });
    list.push(...STOP_COLUMNS);
    list.push({ key: "totalStop", label: "Total Stop", time: true });
    if (isHours) list.push({ key: "workMinutes", label: "Jam Kerja", time: true });
    list.push({ key: "productionMinutes", label: "Jam Produksi", time: true });
    if (!isHours) list.push({ key: "timeEfficiency", label: "Eff Jam Produksi", percent: true });
    list.push({ key: "quantity", label: "Hasil Produksi" });
    if (entity === "operator" || isHours) list.push({ key: "capacity", label: "Kapasitas" });
    list.push({
      key: entity === "machine" && isHours ? "recondition" : "reject",
      label: entity === "machine" && isHours ? "Recondisi" : "Reject",
    });
    if (isHours) list.push({ key: "timeEfficiency", label: "Eff Jam Produksi", percent: true });
    list.push({ key: "productivity", label: "Produktivitas", percent: true });
    list.push({ key: "efficiency", label: "Efisiensi", percent: true });
    return list;
  }, [isHours, entity]);

  function cell(metrics: EfficiencyMetrics, col: Column): string {
    const raw = metrics[col.key];
    if (raw === null || raw === undefined) return "-";
    const divider = isHours && col.time ? 60 : 1;
    return `${fmt(Number(raw) / divider, col.percent ? 3 : 2)}${col.percent ? "%" : ""}`;
  }

  async function handleExport() {
    if (!report) return;
    setExporting(true);
    try {
      const rows = report.data.map((row, index) => {
        const out: Record<string, string | number> = {};
        if (selection) out.Tanggal = dateLabel(row.date);
        else {
          out["No."] = index + 1;
          out[entity === "machine" ? "Mesin / Proses" : "Nama Operator"] = row.name;
          if (entity === "operator") out["MC / Proses"] = row.machineName ?? row.machineNames.join(", ");
        }
        for (const column of columns) out[column.label] = cell(row, column);
        return out;
      });
      const sheet = XLSX.utils.json_to_sheet(rows);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, `Efisiensi ${name}`);
      XLSX.writeFile(book, `Efisiensi_${entity}_${view}_${area}.xlsx`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor laporan efisiensi.");
    } finally {
      setExporting(false);
    }
  }

  if (forbidden) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Laporan LHP tidak tersedia untuk area DJG.
      </p>
    );
  }

  const totalPages = report?.pagination.totalPages ?? 1;
  const identityColumns = selection ? 1 : entity === "operator" ? 3 : 2;
  const span = identityColumns + columns.length + (selection ? 0 : 1);

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <p className="eyebrow">Laporan آ· Efisiensi {name}</p>
          <div className="mt-2">
            <ModuleHeader
              icon={BarChart3}
              title={
                selection
                  ? `Efisiensi ${name}: ${selection.name}`
                  : `${recap ? "Rekap " : ""}Efisiensi ${name}`
              }
              description={
                isHours
                  ? "Rekap satu bulan penuh. Semua kolom waktu dalam jam dan mengikuti area serta bulan yang dipilih."
                  : "Tanggal berdasarkan waktu input (created_at). Kolom waktu termasuk Jam Produksi dalam menit."
              }
            />
          </div>
        </div>

        {selection ? (
          <button
            type="button"
            className="btn btn-secondary btn-default"
            onClick={() => {
              setSelection(null);
              setDetailInput("");
              setDetailSearch("");
              setPage(1);
            }}
          >
            <ArrowLeft size={14} />
            Kembali ke {recap ? "Rekap" : "Daftar"}
          </button>
        ) : null}
      </header>

      {!selection ? (
        <form
          className="card-panel animate-rise overflow-hidden"
          onSubmit={(e) => {
            e.preventDefault();
            if (recap ? !month : invalidRange) return;
            setSearch(searchInput);
            setPage(1);
            // Direct reload: the effect only re-fires when a dependency changes,
            // so an unchanged (e.g. empty) search must still re-query here.
            void load();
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
                      setArea(e.target.value as LhpArea);
                      setPage(1);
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
                      setMonth(e.target.value);
                      const range = monthRange(e.target.value);
                      setDateFrom(range.from);
                      setDateTo(range.to);
                      setPage(1);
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
                          setDateFrom(e.target.value);
                          setPage(1);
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
                          setDateTo(e.target.value);
                          setPage(1);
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
                    Cari {name.toLowerCase()}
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
                      placeholder={`Kata kunci nama ${name.toLowerCase()}...`}
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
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
      ) : (
        <form
          className="card-panel flex flex-wrap items-end gap-3 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            setDetailSearch(detailInput);
            setPage(1);
            void load();
          }}
        >
          <label className="field min-w-40 flex-1">
            <span className="field-label">Cari tanggal</span>
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="field-input pl-9"
                type="search"
                placeholder="17/09/2026"
                maxLength={200}
                value={detailInput}
                onChange={(e) => setDetailInput(e.target.value)}
              />
            </div>
          </label>
          <button type="submit" className="btn btn-primary btn-default">
            Cari
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
            <MapPin size={12} className="text-slate-400" />
            {AREA_LABELS[area]}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold tabular-nums text-slate-600">
            <CalendarDays size={12} className="text-slate-400" />
            {recap ? month : `${dateLabel(dateFrom)} - ${dateLabel(dateTo)}`}
          </span>
          <span className="text-xs text-slate-400">
            {selection ? "Rincian harian" : recap ? "Rekap bulanan" : "Ringkasan periode"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-soft btn-default" disabled={loading} onClick={() => void load()}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Muat Ulang
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-default"
            onClick={() => void handleExport()}
            disabled={loading || exporting || !report}
          >
            {exporting ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
            Export Excel
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <div className="card-panel overflow-hidden" aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex items-center gap-2">
            <Table2 size={14} className="text-slate-500" />
            <h3 className="text-sm font-bold text-slate-900">
              {selection
                ? `Rincian Harian - ${selection.name}`
                : recap
                  ? `Rekap Efisiensi ${name}`
                  : `Tabel Efisiensi ${name}`}
            </h3>
          </div>
          <p className="text-xs text-slate-500">{isHours ? "Satuan waktu: jam" : "Satuan waktu: menit"}</p>
        </div>

        <div className="overflow-x-auto" role="region" aria-label="Tabel laporan efisiensi" tabIndex={0}>
          <table className="w-max min-w-full border-collapse text-sm tabular-nums">
            <thead className="bg-slate-50 text-left">
              <tr>
                {selection ? (
                  <th scope="col" className="table-header sticky top-0 z-10">
                    Tanggal
                  </th>
                ) : (
                  <>
                    <th scope="col" className="table-header sticky top-0 z-10 w-12">
                      No.
                    </th>
                    <th scope="col" className="table-header sticky top-0 z-10">
                      {entity === "machine" ? "Mesin / Proses" : "Nama Operator"}
                    </th>
                    {entity === "operator" ? (
                      <th scope="col" className="table-header sticky top-0 z-10">
                        MC / Proses
                      </th>
                    ) : null}
                  </>
                )}
                {columns.map((col, index) => (
                  <th
                    scope="col"
                    key={`${col.key}-${col.label}-${index}`}
                    className="table-header sticky top-0 z-10 whitespace-nowrap text-right"
                  >
                    {col.label}
                  </th>
                ))}
                {!selection ? (
                  <th scope="col" className="table-header sticky top-0 z-10 text-right">
                    Aksi
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="p-10 text-center text-slate-500" colSpan={span} role="status">
                    <span className="inline-flex items-center gap-2">
                      <RefreshCw size={14} className="animate-spin" />
                      Memuat laporan...
                    </span>
                  </td>
                </tr>
              ) : !report?.data.length ? (
                <tr>
                  <td className="p-10 text-center text-slate-400" colSpan={span}>
                    Tidak ada data sesuai filter.
                  </td>
                </tr>
              ) : (
                report.data.map((row, index) => (
                  <tr
                    className="border-t border-slate-100 hover:bg-slate-50"
                    key={`${row.entityKey}/${row.machineKey}/${row.date}/${index}`}
                  >
                    {selection ? (
                      <th scope="row" className="table-cell whitespace-nowrap text-left">
                        {dateLabel(row.date)}
                      </th>
                    ) : (
                      <>
                        <td className="table-cell tabular-nums text-slate-400">
                          {(page - 1) * pageSize + index + 1}
                        </td>
                        <th scope="row" className="table-cell whitespace-nowrap text-left font-bold text-slate-900">
                          {row.name}
                        </th>
                        {entity === "operator" ? (
                          <td className="table-cell text-slate-500">
                            {row.machineName ?? row.machineNames.join(", ")}
                          </td>
                        ) : null}
                      </>
                    )}
                    {columns.map((col, colIndex) => (
                      <td
                        key={`${col.key}-${col.label}-${colIndex}`}
                        className="table-cell whitespace-nowrap text-right tabular-nums"
                      >
                        {cell(row, col)}
                      </td>
                    ))}
                    {!selection ? (
                      <td className="table-cell text-right">
                        <button
                          type="button"
                          className="btn btn-secondary btn-compact whitespace-nowrap"
                          aria-label={`Lihat detail ${row.name}`}
                          onClick={() => {
                            setSelection({ entityKey: row.entityKey, name: row.name });
                            setDetailInput("");
                            setDetailSearch("");
                            setPage(1);
                          }}
                        >
                          Lihat Detail
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-slate-200 bg-slate-50 px-5 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p role="status" className="tabular-nums text-slate-600">
              {report
                ? `${fmt(report.pagination.total)} baris · Halaman ${page} / ${totalPages}`
                : "-"}
            </p>
            <label className="flex items-center gap-2">
              <span className="field-label">Baris</span>
              <select
                value={pageSize}
                className="h-9 cursor-pointer rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-700 outline-none transition-colors focus:border-slate-500"
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                {[25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-secondary btn-default"
              disabled={loading || page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} />
              Sebelumnya
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-default"
              disabled={loading || !report || page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {report && selection ? (
        <dl className="card-panel animate-rise grid grid-cols-2 gap-4 p-5 sm:max-w-md">
          {entity === "machine" ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Jumlah Operator</dt>
              <dd className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                {fmt(report.summary.operatorCount)}
              </dd>
            </div>
          ) : null}
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Hari Kerja</dt>
            <dd className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
              {fmt(report.summary.workDays)}
              <span className="ml-1 text-sm font-semibold text-slate-500">hari</span>
            </dd>
          </div>
        </dl>
      ) : null}
    </section>
  );
}

