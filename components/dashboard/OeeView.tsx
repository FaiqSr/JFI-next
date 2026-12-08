"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Gauge,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Table2,
  Target,
} from "lucide-react";
import * as XLSX from "xlsx";
import { useSession } from "@/lib/client/auth/session";
import { getOee } from "@/lib/client/api";
import { AREA_LABELS, allowedAreas, LHP_AREAS } from "@/lib/client/config/areas";
import type { OeeAverage, LhpArea, LhpAreaSelection, OeeResponse, OeeRow, OeeSummary } from "@/lib/client/types";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { ModuleHeader } from "@/components/dashboard/ModuleHeader";

type PeriodMode = "month" | "range";

/** One rendered column; `numeric` right-aligns, `percent` appends "%". */
interface Column {
  header: string;
  numeric?: boolean;
  percent?: boolean;
  digits?: number;
  /** Tailwind min-width class applied to the header and every cell. */
  minW?: string;
  value: (row: OeeRow | OeeSummary | OeeAverage) => number | null;
}

function fmt(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return value.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function pct(value: number | null | undefined, digits = 2): string {
  return value === null || value === undefined ? "-" : `${fmt(value, digits)}%`;
}

function dateLabel(date: string | null | undefined): string {
  return date ? date.split("-").reverse().join("/") : "-";
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function currentYear(): string {
  return String(new Date().getFullYear());
}

function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

const num =
  (key: keyof OeeRow) =>
  (row: OeeRow | OeeSummary | OeeAverage): number | null => {
    const raw = (row as unknown as Record<string, unknown>)[key as string];
    return raw === null || raw === undefined ? null : Number(raw);
  };

/**
 * Factory column order for the OEE worksheet:
 * No. · Machine · A–F · Totals · Loading/Operating/ST/Qty · G/H · ratios.
 */
const COLUMNS: Column[] = [
  { header: "A", numeric: true, minW: "min-w-14", value: num("a") },
  { header: "B", numeric: true, minW: "min-w-14", value: num("b") },
  { header: "C", numeric: true, minW: "min-w-14", value: num("c") },
  { header: "D", numeric: true, minW: "min-w-14", value: num("d") },
  { header: "E", numeric: true, minW: "min-w-14", value: num("e") },
  { header: "F", numeric: true, minW: "min-w-14", value: num("f") },
  { header: "Total Breakdown/Setup", numeric: true, minW: "min-w-40", value: num("totalStop") },
  { header: "Loading Time", numeric: true, minW: "min-w-28", value: num("loadingTime") },
  { header: "Operating Time", numeric: true, minW: "min-w-28", value: num("operatingTime") },
  { header: "Standard Cycle Time", numeric: true, digits: 3, minW: "min-w-36", value: num("standardCycleTime") },
  { header: "Qty Proceed", numeric: true, digits: 0, minW: "min-w-24", value: num("qtyProceed") },
  { header: "G", numeric: true, minW: "min-w-14", value: num("reject") },
  { header: "H", numeric: true, minW: "min-w-14", value: num("rework") },
  { header: "Total Scrap/Rework/Startup loss", numeric: true, minW: "min-w-48", value: num("totalScrap") },
  { header: "PRODUKTIVITAS", numeric: true, percent: true, minW: "min-w-32", value: num("productivity") },
  { header: "AVAILABILITY", numeric: true, percent: true, minW: "min-w-32", value: num("availability") },
  { header: "PERFORMANCE", numeric: true, percent: true, minW: "min-w-32", value: num("performance") },
  { header: "QUALITY", numeric: true, percent: true, minW: "min-w-28", value: num("quality") },
  { header: "OEE", numeric: true, percent: true, minW: "min-w-24", value: num("oee") },
];

const TABLE_MIN_WIDTH = "min-w-[2200px]";
const IDENTITY_COLUMNS = 2;
const PAGE_SIZE_OPTIONS = [25, 50, 100];

/** Laporan OEE per mesin: filter periode, KPI ringkas, tabel, ekspor Excel. */
export function OeeView() {
  const { user } = useSession();
  const unrestricted = Boolean(user?.permissions?.includes("*")) || user?.role_name === "ADMIN";
  const lhpAreas = allowedAreas(user).filter((code): code is LhpArea =>
    (LHP_AREAS as readonly string[]).includes(code),
  );
  const lockedArea = !unrestricted && lhpAreas.length === 1 ? lhpAreas[0] : null;
  const forbidden = !unrestricted && lhpAreas.length === 0 && allowedAreas(user).length > 0;
  const canSeeAll = unrestricted || lhpAreas.length > 1;

  const [area, setArea] = useState<LhpAreaSelection>(lockedArea ?? (canSeeAll ? "ALL" : "RING_1"));
  const areaLabel = area === "ALL" ? "Semua Area" : AREA_LABELS[area];
  const [mode, setMode] = useState<PeriodMode>("month");
  const [month, setMonth] = useState(currentMonth());
  const [year, setYear] = useState(currentYear());
  const [fromMonth, setFromMonth] = useState(currentMonth());
  const [toMonth, setToMonth] = useState(currentMonth());
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [report, setReport] = useState<OeeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const dateRange = useMemo(() => {
    if (mode === "month") return monthRange(month);
    if (fromMonth && toMonth) {
      return { from: monthRange(fromMonth).from, to: monthRange(toMonth).to };
    }
    return { from: "", to: "" };
  }, [mode, month, fromMonth, toMonth]);

  const invalidRange = Boolean(dateRange.from && dateRange.to && dateRange.from > dateRange.to);
  const invalidForm = mode === "month" ? !month : invalidRange;

  const load = useCallback(async () => {
    if (forbidden) return;
    if (!dateRange.from || !dateRange.to) return;
    setLoading(true);
    setError(null);
    try {
      setReport(await getOee({ area, dateFrom: dateRange.from, dateTo: dateRange.to }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat laporan OEE.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [area, dateRange, forbidden]);

  useEffect(() => {
    if (forbidden) return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, forbidden]);

  const rows = useMemo(() => {
    const data = report?.data ?? [];
    const keyword = search.trim().toLowerCase();
    if (!keyword) return data;
    return data.filter((row) => row.machine.toLowerCase().includes(keyword));
  }, [report, search]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const summary = report?.summary;

  /**
   * Rata-rata antar mesin. Kolom waktu/kuantitas dirata-ratakan sederhana dan
   * rasio dirata-ratakan sebagai persentase; baris mesin tanpa ST sudah
   * dikeluarkan dari `report.data` sehingga tidak menarik rata-rata ke bawah.
   */
  const average = useMemo<OeeAverage | null>(() => {
    const data = report?.data ?? [];
    if (data.length === 0) return null;
    const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const avg = (key: keyof OeeRow) => mean(data.map((row) => row[key] as number));
    return {
      a: avg("a"),
      b: avg("b"),
      c: avg("c"),
      d: avg("d"),
      e: avg("e"),
      f: avg("f"),
      totalStop: avg("totalStop"),
      workMinutes: avg("workMinutes"),
      loadingTime: avg("loadingTime"),
      operatingTime: avg("operatingTime"),
      standardCycleTime: data[0].standardCycleTime,
      qtyProceed: avg("qtyProceed"),
      reject: avg("reject"),
      rework: avg("rework"),
      totalScrap: avg("totalScrap"),
      productivity: avg("productivity"),
      availability: avg("availability"),
      performance: avg("performance"),
      quality: avg("quality"),
      oee: avg("oee"),
      alert: false,
      machineCount: data.length,
    };
  }, [report]);

  function cellText(row: OeeRow | OeeSummary | OeeAverage, col: Column): string {
    const value = col.value(row);
    if (value === null) return "-";
    if (col.percent) return pct(value, col.digits ?? 2);
    return fmt(value, col.digits ?? 2);
  }

  async function handleExport() {
    if (!report) return;
    setExporting(true);
    try {
      const data = report.data.map((row, index) => {
        const out: Record<string, string | number> = { "No.": index + 1, Machine: row.machine };
        for (const col of COLUMNS) out[col.header] = cellText(row, col);
        return out;
      });
      if (average) {
        const row: Record<string, string | number> = { "No.": "—", Machine: "RATA-RATA" };
        for (const col of COLUMNS) row[col.header] = cellText(average, col);
        data.push(row);
      }
      const sheet = XLSX.utils.json_to_sheet(data);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "OEE");
      XLSX.writeFile(book, `OEE_${area}_${dateRange.from}_${dateRange.to}.xlsx`);    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor laporan OEE.");
    } finally {
      setExporting(false);
    }
  }

  if (forbidden) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Laporan OEE tidak tersedia untuk area DJG.
      </p>
    );
  }

  const span = IDENTITY_COLUMNS + COLUMNS.length;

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

      <form
        className="card-panel animate-rise overflow-hidden"
        onSubmit={(e) => {
          e.preventDefault();
          if (invalidForm) return;
          setPage(1);
          void load();
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={14} className="text-slate-500" />
            <h3 className="text-sm font-bold text-slate-900">Filter Laporan</h3>
          </div>
          <p className="text-xs text-slate-500">Pilih area dan periode: bulanan atau rentang bulan.</p>
        </div>

        <div className="flex flex-col divide-y divide-slate-100">
          <section className="flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="eyebrow">Cakupan Laporan</p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Cepat:</span>
                <button
                  type="button"
                  className="btn btn-soft btn-compact"
                  onClick={() => {
                    setMode("month");
                    setMonth(currentMonth());
                    setPage(1);
                  }}
                >
                  Bulan ini
                </button>
                <button
                  type="button"
                  className="btn btn-soft btn-compact"
                  onClick={() => {
                    setMode("range");
                    setFromMonth(`${year}-01`);
                    setToMonth(`${year}-12`);
                    setPage(1);
                  }}
                >
                  Sepanjang {year}
                </button>
                <label className="flex items-center gap-1.5" title="Tahun untuk tombol cepat">
                  <span className="text-xs font-semibold text-slate-500">Tahun</span>
                  <input
                    className="field-input w-20"
                    type="number"
                    min={2000}
                    max={2100}
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="field">
                <span className="field-label">Area</span>
                <select
                  className="field-input cursor-pointer disabled:cursor-not-allowed"
                  disabled={Boolean(lockedArea)}
                  value={area}
                  onChange={(e) => {
                    setArea(e.target.value as LhpAreaSelection);
                    setPage(1);
                  }}
                >
                  {canSeeAll ? <option value="ALL">Semua Area</option> : null}
                  {LHP_AREAS.map((item) => (
                    <option key={item} value={item}>
                      {AREA_LABELS[item]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span className="field-label">Jenis Periode</span>
                <select
                  className="field-input cursor-pointer"
                  value={mode}
                  onChange={(e) => {
                    setMode(e.target.value as PeriodMode);
                    setPage(1);
                  }}
                >
                  <option value="month">Bulanan</option>
                  <option value="range">Rentang</option>
                </select>
              </label>

              {mode === "month" ? (
                <label className="field">
                  <span className="field-label">Bulan</span>
                  <input
                    className="field-input"
                    type="month"
                    value={month}
                    onChange={(e) => {
                      setMonth(e.target.value);
                      setPage(1);
                    }}
                  />
                </label>
              ) : (
                <>
                  <label className="field">
                    <span className="field-label">Dari bulan</span>
                    <input
                      className="field-input"
                      type="month"
                      value={fromMonth}
                      onChange={(e) => {
                        setFromMonth(e.target.value);
                        setPage(1);
                      }}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Sampai bulan</span>
                    <input
                      className="field-input"
                      type="month"
                      min={fromMonth}
                      value={toMonth}
                      onChange={(e) => {
                        setToMonth(e.target.value);
                        setPage(1);
                      }}
                    />
                  </label>
                </>
              )}
            </div>
          </section>

          <section className="flex flex-col gap-3 p-5">
            <p className="eyebrow">Filter Mesin</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="field min-w-0 flex-1 sm:max-w-md">
                <span className="field-label">Cari mesin</span>
                <div className="relative">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    className="field-input pl-9"
                    type="search"
                    placeholder="Kata kunci nama mesin..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
              </label>
              <button type="submit" className="btn btn-primary btn-primary-size shrink-0" disabled={invalidForm}>
                Terapkan Filter
              </button>
            </div>
          </section>
        </div>
      </form>

      {summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            title="Availability"
            value={pct(summary.availability)}
            icon={<Activity size={16} />}
          />
          <MetricCard
            title="Performance"
            value={pct(summary.performance)}
            icon={<Gauge size={16} />}
          />
          <MetricCard
            title="Quality"
            value={pct(summary.quality)}
            icon={<Target size={16} />}
          />
          <MetricCard
            title="OEE"
            value={pct(summary.oee)}
            icon={<Activity size={16} />}
          />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
            <MapPin size={12} className="text-slate-400" />
            {areaLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold tabular-nums text-slate-600">
            <CalendarDays size={12} className="text-slate-400" />
            {`${dateLabel(dateRange.from)} - ${dateLabel(dateRange.to)}`}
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

      {report && (!report.complete || report.warnings.length > 0) ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <p className="font-bold">Perhatian</p>
          <ul className="mt-1 list-inside list-disc">
            {!report.complete ? (
              <li>
                Sumber dipotong pada batas scan {fmt(report.scanCap, 0)} baris; hasil mungkin tidak lengkap.
              </li>
            ) : null}
            {report.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="card-panel overflow-hidden" aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex items-center gap-2">
            <Table2 size={14} className="text-slate-500" />
            <h3 className="text-sm font-bold text-slate-900">Rekap OEE per Mesin</h3>
          </div>
          <p className="text-xs text-slate-500">
            Satuan waktu: menit · Loading Time = {fmt(report?.loadingMinutesPerShift ?? 455, 0)} × jumlah shift − preventive · OEE = Availability × Performance × Quality
          </p>
        </div>

        <div className="overflow-x-auto" role="region" aria-label="Tabel laporan OEE" tabIndex={0}>
          <table className={`w-max ${TABLE_MIN_WIDTH} border-collapse text-sm tabular-nums`}>
            <thead className="bg-slate-50 text-left">
              <tr>
                <th scope="col" className="table-header sticky top-0 z-10 w-14">
                  No.
                </th>
                <th scope="col" className="table-header sticky top-0 z-10 min-w-40">
                  Machine
                </th>
                {COLUMNS.map((col) => (
                  <th
                    scope="col"
                    key={col.header}
                    className={`table-header sticky top-0 z-10 whitespace-nowrap ${col.minW ?? ""} ${
                      col.numeric ? "text-right" : ""
                    }`}
                  >
                    {col.header}
                  </th>
                ))}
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
              ) : rows.length === 0 ? (
                <tr>
                  <td className="p-10 text-center text-slate-400" colSpan={span}>
                    Tidak ada data sesuai filter.
                  </td>
                </tr>
              ) : (
                pageRows.map((row, index) => (
                  <tr className="border-t border-slate-100 hover:bg-slate-50" key={row.machineKey}>
                    <td className="table-cell tabular-nums text-slate-400">
                      {(currentPage - 1) * pageSize + index + 1}
                    </td>
                    <th scope="row" className="table-cell whitespace-nowrap text-left font-bold text-slate-900">
                      {row.machine}
                    </th>
                    {COLUMNS.map((col) => (
                      <td
                        key={col.header}
                        className={`table-cell whitespace-nowrap ${col.numeric ? "text-right" : ""} ${
                          col.header === "OEE" ? "font-bold text-slate-900" : ""
                        }`}
                      >
                        {cellText(row, col)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
            {summary && rows.length > 0 ? (
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                <tr className="border-b border-slate-200">
                  <td className="table-cell" />
                  <td className="table-cell whitespace-nowrap text-left">TOTAL</td>
                  {COLUMNS.map((col) => (
                    <td
                      key={col.header}
                      className={`table-cell whitespace-nowrap ${col.numeric ? "text-right" : ""}`}
                    >
                      {cellText(summary, col)}
                    </td>
                  ))}
                </tr>
                {average ? (
                  <tr>
                    <td className="table-cell" />
                    <td className="table-cell whitespace-nowrap text-left">
                      RATA-RATA ({average.machineCount} mesin)
                    </td>
                    {COLUMNS.map((col) => (
                      <td
                        key={col.header}
                        className={`table-cell whitespace-nowrap ${col.numeric ? "text-right" : ""}`}
                      >
                        {cellText(average, col)}
                      </td>
                    ))}
                  </tr>
                ) : null}
              </tfoot>
            ) : null}
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-slate-200 bg-slate-50 px-5 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p role="status" className="tabular-nums text-slate-600">
              {rows.length} mesin · Halaman {currentPage} / {totalPages}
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
                {PAGE_SIZE_OPTIONS.map((n) => (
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
              disabled={loading || currentPage <= 1}
              onClick={() => setPage(Math.max(1, currentPage - 1))}
            >
              <ChevronLeft size={14} />
              Sebelumnya
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-default"
              disabled={loading || currentPage >= totalPages}
              onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
            >
              Berikutnya
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
