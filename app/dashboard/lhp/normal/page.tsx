"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Table2,
} from "lucide-react";
import * as XLSX from "xlsx";
import { getLhp, getLhpExport } from "@/lib/client/api";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import { AREA_LABELS, allowedAreas, LHP_AREAS } from "@/lib/client/config/areas";
import type { LhpArea, LhpResponse, LhpRow } from "@/lib/client/types";
import { MetricCard } from "@/components/dashboard/ui/MetricCard";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";

const PAGE_SIZE_OPTIONS = [25, 50, 100];

/**
 * Factory column order for the LHP Normal worksheet. `SLOT` / `SUBMIT` have no
 * data source in the current schema yet, so their cells render as "-".
 */
interface Column {
  header: string;
  /** Skip the cell during render (header only). */
  group?: boolean;
  numeric?: boolean;
  /** Append a "%" suffix to the cell value. */
  percent?: boolean;
  /** Tailwind min-width class for this column (applied to header + cells). */
  minW?: string;
}

const COLUMNS: Column[] = [
  { header: "NO.", minW: "min-w-14" },
  { header: "SO", minW: "min-w-28" },
  { header: "KODE", minW: "min-w-32" },
  { header: "TANGGAL", minW: "min-w-28" },
  { header: "SHIFT", minW: "min-w-16" },
  { header: "START", minW: "min-w-20" },
  { header: "STOP", minW: "min-w-20" },
  { header: "NAMA OPERATOR", minW: "min-w-44" },
  { header: "NAMA MESIN", minW: "min-w-36" },
  { header: "PROSES PRODUKSI", minW: "min-w-44" },
  { header: "JAM KERJA", numeric: true, minW: "min-w-24" },
  { header: "MENIT", numeric: true, minW: "min-w-20" },
  { header: "A", numeric: true, minW: "min-w-16" },
  { header: "B", numeric: true, minW: "min-w-16" },
  { header: "C", numeric: true, minW: "min-w-16" },
  { header: "D", numeric: true, minW: "min-w-16" },
  { header: "E", numeric: true, minW: "min-w-16" },
  { header: "F", numeric: true, minW: "min-w-16" },
  { header: "TOTAL STOP", numeric: true, minW: "min-w-24" },
  { header: "JAM PRODUKSI", numeric: true, minW: "min-w-28" },
  { header: "OR/IR", minW: "min-w-20" },
  { header: "SIZE", minW: "min-w-20" },
  { header: "CLASS", minW: "min-w-20" },
  { header: "QTY", numeric: true, minW: "min-w-20" },
  { header: "KETERANGAN", minW: "min-w-40" },
  { header: "ST", numeric: true, minW: "min-w-20" },
  { header: "ST + Margin", numeric: true, minW: "min-w-24" },
  { header: "Reject", numeric: true, minW: "min-w-20" },
  { header: "Eff Production Ratio", numeric: true, percent: true, minW: "min-w-36" },
  { header: "Produktivitas", numeric: true, percent: true, minW: "min-w-32" },
  { header: "Eff", numeric: true, percent: true, minW: "min-w-28" },
];

/** Widened to fit the per-column minimums comfortably. */
const TABLE_MIN_WIDTH = "min-w-[2600px]";

const COLUMN_COUNT = COLUMNS.length;

function fmt(value: number | null | undefined): string {
  return value === null || value === undefined || Number.isNaN(value) ? "-" : value.toLocaleString("id-ID");
}

function fmtNum(value: number | null | undefined, digits = 2): string {
  return value === null || value === undefined || Number.isNaN(value) ? "-" : value.toFixed(digits);
}

/** Renders one cell per column, in the fixed factory order, with matching widths. */
function renderRowCells(row: LhpRow, rowNumber: number): React.ReactNode {
  const pct = (value: number | null | undefined, digits = 2) =>
    `${fmtNum(value, digits)}${value == null ? "" : "%"}`;
  const td = (i: number, text: React.ReactNode, extra = "") => (
    <td key={COLUMNS[i]?.header ?? i} className={`table-cell ${COLUMNS[i]?.minW ?? ""} ${extra}`.trim()}>
      {text}
    </td>
  );

  return [
    td(0, rowNumber, "font-semibold tabular-nums text-slate-400"),
    td(1, row.soNo ?? "-", "whitespace-nowrap"),
    td(2, row.kode ?? "-", "tabular-nums"),
    td(3, row.tanggal ?? "-", "whitespace-nowrap"),
    td(
      4,
      <>
        {row.shift ?? "-"}
        {row.shiftSource === "DERIVED" ? <span className="text-slate-400"> *</span> : null}
      </>,
    ),
    td(5, row.start ?? "-", "tabular-nums"),
    td(6, row.stop ?? "-", "tabular-nums"),
    td(7, row.namaOperator ?? "-", "whitespace-nowrap"),
    td(8, row.namaMesin ?? "-", "whitespace-nowrap"),
    td(9, row.prosesProduksi || "-"),
    td(10, fmtNum(row.jamKerja), "tabular-nums text-right"),
    td(11, fmt(row.menit), "tabular-nums text-right"),
    td(12, fmt(row.a), "tabular-nums text-right"),
    td(13, fmt(row.b), "tabular-nums text-right"),
    td(14, fmt(row.c), "tabular-nums text-right"),
    td(15, fmt(row.d), "tabular-nums text-right"),
    td(16, fmt(row.e), "tabular-nums text-right"),
    td(17, fmt(row.f), "tabular-nums text-right"),
    td(18, fmt(row.totalStop), "tabular-nums text-right"),
    td(19, fmt(row.jamProduksi), "tabular-nums text-right"),
    td(20, row.orIr ?? "-"),
    td(21, row.size ?? "-", "tabular-nums"),
    td(22, row.class ?? "-"),
    td(23, fmt(row.qty), "tabular-nums text-right"),
    td(24, row.timeNote ?? "-", "whitespace-nowrap"),
    td(25, fmtNum(row.st, 3), "tabular-nums text-right"),
    td(26, fmtNum(row.stMargin, 3), "tabular-nums text-right"),
    td(27, fmt(row.reject), "tabular-nums text-right"),
    td(28, pct(row.effProductionRatio), "tabular-nums text-right"),
    td(29, pct(row.produktivitas, 3), "tabular-nums text-right"),
    td(30, pct(row.eff, 3), "tabular-nums text-right"),
  ];
}

/** LHP Normal: filters, KPI summary, table and Excel export. */
export default function LhpNormalPage() {
  const { user } = useSession();
  const unrestricted = Boolean(user?.permissions?.includes("*")) || user?.role_name === "ADMIN";
  // A caller restricted to LHP areas is pinned to one; a DJG-only owner is blocked.
  const lhpAreas = allowedAreas(user).filter((code): code is LhpArea =>
    (LHP_AREAS as readonly string[]).includes(code),
  );
  const lockedArea = !unrestricted && lhpAreas.length === 1 ? lhpAreas[0] : null;
  const forbidden = !unrestricted && lhpAreas.length === 0 && allowedAreas(user).length > 0;

  const [area, setArea] = useState<LhpArea>(lockedArea ?? "RING_1");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [data, setData] = useState<LhpResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const invalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await getLhp({
          area,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          search: search || undefined,
          page,
          pageSize,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat laporan LHP.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [area, dateFrom, dateTo, search, page, pageSize]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const canExport = hasPermission(user, PERM.LHP_READ);

  async function handleExport() {
    setExporting(true);
    try {
      const result = await getLhpExport({
        area,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        search: search || undefined,
      });
      const rows = result.data.map((row, index) => ({
        "NO.": index + 1,
        SO: row.soNo ?? "",
        KODE: row.kode ?? "",
        TANGGAL: row.tanggal ?? "",
        SHIFT: row.shift ?? "",
        "SHIFT (turunan)": row.shiftSource === "DERIVED" ? "ya" : "",
        START: row.start ?? "",
        STOP: row.stop ?? "",
        "NAMA OPERATOR": row.namaOperator ?? "",
        "NAMA MESIN": row.namaMesin ?? "",
        "PROSES PRODUKSI": row.prosesProduksi ?? "",
        "JAM KERJA": row.jamKerja,
        MENIT: row.menit,
        A: row.a ?? "",
        B: row.b ?? "",
        C: row.c ?? "",
        D: row.d ?? "",
        E: row.e ?? "",
        F: row.f ?? "",
        "TOTAL STOP": row.totalStop,
        "JAM PRODUKSI": row.jamProduksi,
        "OR/IR": row.orIr ?? "",
        SIZE: row.size ?? "",
        CLASS: row.class ?? "",
        QTY: row.qty,
        KETERANGAN: row.timeNote ?? "",
        ST: row.st == null ? "" : Number(row.st.toFixed(3)),
        "ST + Margin": row.stMargin == null ? "" : Number(row.stMargin.toFixed(3)),
        Reject: row.reject ?? "",
        "Eff Production Ratio": `${row.effProductionRatio}%`,
        Produktivitas: `${Number(row.produktivitas).toFixed(3)}%`,
        Eff: `${Number(row.eff).toFixed(3)}%`,
      }));
      const sheet = XLSX.utils.json_to_sheet(rows);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "LHP");
      XLSX.writeFile(book, `LHP_${area}_${dateFrom || "awal"}_${dateTo || "kini"}.xlsx`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor laporan LHP.");
    } finally {
      setExporting(false);
    }
  }

  const totalPages = data?.pagination.totalPages ?? 1;
  const summary = data?.summary;

  if (forbidden) {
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
          {AREA_LABELS[area]}
        </span>
      </header>

      <form
        className="card-panel animate-rise overflow-hidden"
        onSubmit={(e) => {
          e.preventDefault();
          if (invalidRange) return;
          setSearch(searchInput);
          setPage(1);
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
                <span className="field-label">Dari tanggal</span>
                <div className="control w-full">
                  <Calendar size={14} className="shrink-0 text-slate-400" />
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setPage(1);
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
                    min={dateFrom}
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      setPage(1);
                    }}
                    className="control-input"
                  />
                </div>
              </label>
            </div>
            {invalidRange ? (
              <p className="text-xs font-semibold text-red-600">Tanggal mulai harus sebelum tanggal selesai.</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4">
            <p className="eyebrow">Pencarian</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="field min-w-0 flex-1 sm:max-w-md">
                <span className="field-label">Kata kunci</span>
                <div className="relative">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    className="field-input pl-9"
                    type="search"
                    maxLength={200}
                    placeholder="Cari operator / mesin / SO / KODE..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                </div>
              </label>
              <button type="submit" className="btn btn-primary btn-primary-size shrink-0" disabled={invalidRange}>
                Terapkan Filter
              </button>
            </div>
          </div>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold tabular-nums text-slate-600">
          <CalendarDays size={12} className="text-slate-400" />
          {dateFrom || dateTo ? `${dateFrom || "awal"} - ${dateTo || "kini"}` : "Semua periode"}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-soft btn-default" disabled={loading} onClick={() => void load()}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Muat Ulang
          </button>
          {canExport ? (
            <button
              type="button"
              className="btn btn-secondary btn-default"
              onClick={() => void handleExport()}
              disabled={exporting}
            >
              {exporting ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
              Export Excel
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MetricCard
          title="Total Baris"
          value={summary?.total ?? 0}
          icon={<ClipboardList size={18} strokeWidth={1.75} />}
          subtitle="Seluruh lembar kerja periode ini"
        />
        <MetricCard title="Rata-rata Eff" value={summary?.avgEff ?? "-"} unit="%" subtitle="Efisiensi jam produksi" />
      </div>

      <div className="card-panel overflow-hidden" aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex items-center gap-2">
            <Table2 size={14} className="text-slate-500" />
            <h3 className="text-sm font-bold text-slate-900">Tabel LHP Normal</h3>
          </div>
          <p className="text-xs text-slate-500">Jam Kerja (jam) · Menit, Jam Produksi, Stop A–F (menit)</p>
        </div>

        <div className="overflow-x-auto">
          <table className={`w-full ${TABLE_MIN_WIDTH} border-collapse text-left text-sm`}>
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                {COLUMNS.map((column) => (
                  <th
                    key={column.header}
                    className={`table-header whitespace-nowrap ${column.minW ?? ""}${column.numeric ? " text-right" : ""}`}
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={`skeleton-${i}`} className="border-b border-slate-100">
                    <td colSpan={COLUMN_COUNT} className="px-4 py-3">
                      <div className="h-3.5 animate-pulse rounded-md bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : !data?.data.length ? (
                <tr>
                  <td colSpan={COLUMN_COUNT} className="px-4 py-12 text-center text-sm text-slate-400">
                    Tidak ada data yang ditemukan.
                  </td>
                </tr>
              ) : (
                data.data.map((row: LhpRow, index) => (
                  <tr key={row.id} className="border-b border-slate-100 transition-colors duration-100 hover:bg-slate-50">
                    {renderRowCells(row, (page - 1) * pageSize + index + 1)}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-slate-200 bg-slate-50 px-5 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="tabular-nums text-slate-600">
              {fmt(data?.pagination.total ?? 0)} baris
              {data?.summaryCapped ? " · ringkasan dibatasi" : ""}
              {data?.truncated ? " · hasil dipotong" : ""}
            </p>
            <label className="flex items-center gap-2">
              <span className="field-label">Baris</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-9 cursor-pointer rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-700 outline-none transition-colors focus:border-slate-500"
              >
                {PAGE_SIZE_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn btn-secondary btn-default"
            >
              <ChevronLeft size={14} />
              Sebelumnya
            </button>
            <span className="px-1 font-bold tabular-nums text-slate-700">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
              className="btn btn-secondary btn-default"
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
