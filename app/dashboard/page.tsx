"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Gauge,
  Layers,
  LayoutDashboard,
  ListChecks,
  RefreshCw,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { useSession } from "@/lib/client/session";
import { getStats } from "@/lib/client/api";
import { useDashboardFilter } from "@/lib/client/dashboard-filter";
import { AREA_LABELS, allowedAreas } from "@/lib/client/areas";
import { formatDateTime, minutesToHours } from "@/lib/client/time";
import type { DashboardStats } from "@/lib/client/types";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { ModuleHeader } from "@/components/dashboard/ModuleHeader";
import {
  ModuleDistributionChart,
  NonProductiveBreakdownChart,
  TopOperatorsChart,
} from "@/components/dashboard/Charts";

type Preset = "7d" | "30d" | "90d" | "month" | "all";

const MODULE_LABELS: Record<string, string> = {
  ring1: "Ring 1",
  ring2: "Ring 2",
  ring3: "Ring 3",
  djg: "DJG",
  se: "SE",
  gnm: "GNM",
};

const PRESETS: { id: Preset; label: string }[] = [
  { id: "7d", label: "7 Hari" },
  { id: "30d", label: "30 Hari" },
  { id: "90d", label: "90 Hari" },
  { id: "month", label: "Bulan Ini" },
  { id: "all", label: "Semua" },
];

function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function presetRange(preset: Preset): { dateFrom: string; dateTo: string } {
  const today = new Date();
  const to = iso(today);
  switch (preset) {
    case "7d":
      return { dateFrom: iso(new Date(today.getTime() - 6 * 864e5)), dateTo: to };
    case "30d":
      return { dateFrom: iso(new Date(today.getTime() - 29 * 864e5)), dateTo: to };
    case "90d":
      return { dateFrom: iso(new Date(today.getTime() - 89 * 864e5)), dateTo: to };
    case "month":
      return { dateFrom: `${to.slice(0, 7)}-01`, dateTo: to };
    case "all":
      return { dateFrom: "", dateTo: "" };
  }
}

function fmtPeriod(value: string): string {
  if (!value) return "Semua periode";
  const parts = value.split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
}

/** Level-4 panel shell: a `bg-slate-50` title strip over a padded body. */
function Panel({
  icon: Icon,
  title,
  hint,
  bodyClassName = "p-5",
  children,
}: {
  icon: React.ElementType;
  title: string;
  hint?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className="card-panel animate-rise flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200 bg-slate-50 px-5 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Icon size={15} className="shrink-0 text-slate-400" />
          <h3 className="truncate text-sm font-extrabold tracking-tight text-slate-900">{title}</h3>
        </div>
        {hint ? <p className="truncate text-xs text-slate-500">{hint}</p> : null}
      </div>
      <div className={`flex flex-1 flex-col ${bodyClassName}`}>{children}</div>
    </section>
  );
}

/** Top module by worksheet count, shown as a ranked share list in the KPI strip. */
function ModuleShareCard({ stats, onlyKeys }: { stats: DashboardStats; onlyKeys?: string[] }) {
  const keys = onlyKeys ?? Object.keys(MODULE_LABELS);
  const entries = keys
    .map((key) => ({ key, count: stats.moduleCounts?.[key] ?? 0, label: MODULE_LABELS[key] }))
    .sort((a, b) => b.count - a.count);

  const max = Math.max(...entries.map((e) => e.count), 1);
  const total = entries.reduce((acc, e) => acc + e.count, 0);

  return (
    <section className="card-panel animate-rise flex flex-col overflow-hidden sm:col-span-2 xl:col-span-1">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
        <div className="flex items-center gap-2">
          <Layers size={15} className="shrink-0 text-slate-400" />
          <h3 className="text-sm font-extrabold tracking-tight text-slate-900">Sebaran per Modul</h3>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-2.5 p-5">
        {entries.map(({ key, count, label }) => (
          <div key={key} className="flex items-center gap-3">
            <span className="w-14 shrink-0 truncate text-[11px] font-bold uppercase tracking-wide text-slate-500">
              {label}
            </span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <span
                className="block h-full rounded-full bg-slate-400"
                style={{ width: `${Math.round((count / max) * 100)}%` }}
              />
            </span>
            <span className="w-10 shrink-0 text-right text-xs font-extrabold tabular-nums text-slate-900">
              {count.toLocaleString("id-ID")}
            </span>
            <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-slate-400">
              {total > 0 ? `${Math.round((count / total) * 100)}%` : "0%"}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** A-F non-productive minutes for the breakdown chart. */
function nonProductiveValues(stats: DashboardStats | null): number[] {
  const b = stats?.nonProductiveBreakdown;
  return [b?.gantiOrderA ?? 0, b?.repairB ?? 0, b?.materialTungguC ?? 0, b?.operatorD ?? 0, b?.maintenanceE ?? 0, b?.checkingF ?? 0];
}

/** Overview: period filter, KPI strip, analysis panels and recent activity. */
export default function OverviewPage() {
  const { user } = useSession();
  const { setFilter, setModuleCounts, setLoading: setBadgeLoading } = useDashboardFilter() ?? {
    setFilter: () => {},
    setModuleCounts: () => {},
    setLoading: () => {},
  };
  // Areas the caller may read; a single-area caller is shown a scoped dashboard.
  const areas = useMemo(() => allowedAreas(user), [user]);
  const scopedOnly = areas.length === 1 ? areas[0] : null;
  const isForeman = Boolean(scopedOnly);

  const [preset, setPreset] = useState<Preset>("30d");
  const [applied, setApplied] = useState(() => presetRange("30d"));
  const [draftFrom, setDraftFrom] = useState(() => presetRange("30d").dateFrom);
  const [draftTo, setDraftTo] = useState(() => presetRange("30d").dateTo);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await getStats({
        dateFrom: applied.dateFrom || undefined,
        dateTo: applied.dateTo || undefined,
        module: scopedOnly ?? undefined,
      });
      setStats(data);
      // Share the area counts + applied range with the sidebar badges.
      setModuleCounts(data.moduleCounts ?? null);
      setFilter({
        dateFrom: applied.dateFrom,
        dateTo: applied.dateTo,
        label: applied.dateFrom
          ? `${fmtPeriod(applied.dateFrom)} – ${fmtPeriod(applied.dateTo)}`
          : "Semua periode",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat statistik.");
    } finally {
      setLoading(false);
      setBadgeLoading(false);
    }
  }, [applied.dateFrom, applied.dateTo, scopedOnly, setFilter, setModuleCounts, setBadgeLoading]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  // Auto-refresh every 30s — STATS ONLY (never touches other endpoints).
  useEffect(() => {
    const timer = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const dirty = draftFrom !== applied.dateFrom || draftTo !== applied.dateTo;
  const invalid = Boolean(draftFrom && draftTo && draftFrom > draftTo);

  function applyPreset(next: Preset) {
    setPreset(next);
    const range = presetRange(next);
    setDraftFrom(range.dateFrom);
    setDraftTo(range.dateTo);
    setApplied(range);
    setLoading(true);
    setBadgeLoading(true);
  }

  const foremanModuleKey = useMemo(
    () => (scopedOnly
      ? Object.keys(MODULE_LABELS).find((k) => MODULE_LABELS[k] === AREA_LABELS[scopedOnly]) ?? null
      : null),
    [scopedOnly],
  );

  const chartKeys = useMemo(
    () => (foremanModuleKey ? [foremanModuleKey] : Object.keys(MODULE_LABELS)),
    [foremanModuleKey],
  );
  const labels = useMemo(() => chartKeys.map((k) => MODULE_LABELS[k]), [chartKeys]);
  const values = useMemo(
    () => chartKeys.map((k) => stats?.moduleCounts?.[k] ?? 0),
    [chartKeys, stats],
  );

  const areaLabel = scopedOnly ? AREA_LABELS[scopedOnly] : null;
  const recent = stats?.recentActivities ?? [];

  return (
    <div className="flex flex-col gap-5">
      {/* 1 — Page header: identity + active scope */}
      <header className="flex animate-rise flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">{isForeman ? "Produksi · Area Anda" : "Analitik · Ringkasan Produksi"}</p>
          <div className="mt-2">
            <ModuleHeader
              icon={LayoutDashboard}
              title={areaLabel ? `Dashboard ${areaLabel}` : "Dashboard Produksi"}
              description={
                isForeman
                  ? "Ringkasan lembar kerja, output, dan waktu non-produktif pada lini produksi Anda."
                  : "Ringkasan lintas lini produksi: volume lembar kerja, output barang jadi, dan waktu non-produktif."
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700">
            <CalendarDays size={13} className="text-slate-400" />
            {applied.dateFrom ? `${fmtPeriod(applied.dateFrom)} – ${fmtPeriod(applied.dateTo)}` : "Semua periode"}
          </span>
          {user?.role_name ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white">
              {user.role_name}
            </span>
          ) : null}
        </div>
      </header>

      {/* 2 — Filter panel: period presets + custom range */}
      <section className="card-panel animate-rise overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={15} className="text-slate-400" />
            <h3 className="text-sm font-extrabold tracking-tight text-slate-900">Periode Laporan</h3>
          </div>
          <p className="text-xs text-slate-500">Pilih preset cepat atau rentang tanggal khusus.</p>
        </div>

        <div className="flex flex-col gap-5 p-5">
          <div>
            <p className="field-label mb-2">Preset Cepat</p>
            <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
              {PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyPreset(item.id)}
                  className={`h-9 rounded-lg border px-3.5 text-xs font-bold transition-colors duration-150 ${
                    preset === item.id
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <p className="field-label mb-2">Rentang Khusus</p>
              <div className="control w-full sm:w-auto">
                <Calendar size={14} className="shrink-0 text-slate-400" />
                <input
                  type="date"
                  value={draftFrom}
                  onChange={(e) => {
                    setDraftFrom(e.target.value);
                    setPreset("all");
                  }}
                  className="control-input"
                  aria-label="Tanggal mulai"
                />
                <span className="control-label">s/d</span>
                <input
                  type="date"
                  value={draftTo}
                  onChange={(e) => {
                    setDraftTo(e.target.value);
                    setPreset("all");
                  }}
                  className="control-input"
                  aria-label="Tanggal selesai"
                />
              </div>
              {invalid ? (
                <p className="mt-2 text-xs font-semibold text-red-600">
                  Tanggal mulai harus sebelum tanggal selesai.
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setApplied({ dateFrom: draftFrom, dateTo: draftTo });
                  setLoading(true);
                  setBadgeLoading(true);
                }}
                disabled={loading || invalid}
                className="btn btn-primary btn-primary-size"
              >
                {loading ? <RefreshCw size={13} className="animate-spin" /> : <Calendar size={13} />}
                {loading ? "Memuat..." : "Terapkan"}
              </button>
              <button
                type="button"
                onClick={() => applyPreset("all")}
                disabled={loading}
                className="btn btn-secondary btn-default"
              >
                Reset
              </button>
            </div>
          </div>

          {dirty && !invalid ? (
            <p className="flex items-center gap-1.5 text-xs text-amber-600">
              <Gauge size={13} />
              Ada perubahan periode yang belum diterapkan.
            </p>
          ) : null}
        </div>
      </section>

      {error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {/* 3 — KPI strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Lembar Kerja"
          value={stats?.totalRecords ?? 0}
          unit="Jobs"
          subtitle="Total form kerja tersimpan"
          icon={<ClipboardList size={18} strokeWidth={1.75} />}
        />
        <MetricCard
          title="Total Finish Good (FG)"
          value={stats?.totalFinishGood ?? 0}
          unit="Pcs"
          subtitle="Total kuantitas barang jadi"
          icon={<CheckCircle2 size={18} strokeWidth={1.75} />}
        />
        <MetricCard
          title="Durasi Non-Produktif"
          value={stats?.totalNonProductiveMinutes ?? 0}
          unit="Menit"
          subtitle={`akumulasi A-F (${minutesToHours(stats?.totalNonProductiveMinutes ?? 0)})`}
          icon={<Clock size={18} strokeWidth={1.75} />}
        />
        {stats ? (
          <ModuleShareCard stats={stats} onlyKeys={foremanModuleKey ? [foremanModuleKey] : undefined} />
        ) : (
          <MetricCard title="Sebaran per Modul" value="-" />
        )}
      </div>

      {/* 4 — Analysis panels: distribution + non-productive breakdown */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Panel
          icon={Gauge}
          title={isForeman ? "Distribusi Pekerjaan Area Anda" : "Distribusi Pekerjaan per Modul"}
          hint={isForeman ? "Total lembar kerja pada area Anda" : "Proporsi lembar kerja tiap lini produksi"}
        >
          {values.some((v) => v > 0) ? (
            <ModuleDistributionChart title="Distribusi Modul" labels={labels} values={values} />
          ) : (
            <p className="py-16 text-center text-sm text-slate-400">Belum ada data.</p>
          )}
        </Panel>

        <Panel
          icon={Gauge}
          title="Breakdown Waktu Non-Produktif (A-F)"
          hint="Total menit ganti order, repair, tunggu material, dll."
        >
          <NonProductiveBreakdownChart
            title="Breakdown Non-Produktif"
            labels={[
              "A (Ganti Order)",
              "B (Repair/Rework)",
              "C (Tunggu Material)",
              "D (Operator)",
              "E (Maintenance)",
              "F (Checking)",
            ]}
            values={nonProductiveValues(stats)}
          />
        </Panel>
      </div>

      {/* 4 - Operator leaderboard + latest submissions */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Panel
          icon={Users}
          title="Aktivitas Operator Terbanyak"
          hint="Jumlah pengerjaan & output per operator"
        >
          {stats?.topOperators && stats.topOperators.length > 0 ? (
            <TopOperatorsChart title="Top Operator" operators={stats.topOperators} />
          ) : (
            <p className="py-16 text-center text-sm text-slate-400">Belum ada data.</p>
          )}
        </Panel>

        <Panel
          icon={ListChecks}
          title="Aktivitas Produksi Terbaru"
          hint="15 data pengerjaan terakhir dari mobile app"
          bodyClassName="gap-2 overflow-y-auto px-5 pt-4 pb-4 max-h-[320px]"
        >
          {recent.length > 0 ? (
            recent.map((activity) => (
              <div
                key={`${activity.module}-${activity.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="shrink-0 rounded bg-slate-900 px-1.5 py-0.5 text-[11px] font-extrabold text-white">
                    {activity.module}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-900">
                      {activity.soNo || "SO-N/A"} - {activity.namaOperator}
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      {activity.productName || "General Product"}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-xs font-extrabold tabular-nums text-slate-900">
                    {activity.finishGood ?? 0} pcs
                  </div>
                  <div className="text-[11px] tabular-nums text-slate-400">
                    {formatDateTime(activity.createdAt)}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center gap-1 py-14 text-center">
              <p className="text-sm text-slate-400">Belum ada data aktivitas</p>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
