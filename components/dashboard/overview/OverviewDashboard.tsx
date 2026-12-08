"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, ClipboardList, Clock, Gauge, LayoutDashboard, Users } from "lucide-react";
import { useSession } from "@/lib/client/auth/session";
import { getStats } from "@/lib/client/api";
import { useDashboardFilter } from "@/lib/client/hooks/dashboard-filter";
import { AREA_LABELS, allowedAreas } from "@/lib/client/config/areas";
import type { DashboardStats } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { MetricCard } from "@/components/dashboard/ui/MetricCard";
import {
  ModuleDistributionChart,
  NonProductiveBreakdownChart,
  TopEfficiencyChart,
} from "@/components/dashboard/ui/Charts";
import { OVERVIEW_MODULE_LABELS, ModuleShareCard } from "./ModuleShareCard";
import { PeriodToolbar } from "./PeriodToolbar";
import { OverviewPanel, RecentActivityPanel } from "./RecentActivityPanel";
import { formatPeriodLabel, overviewPresetRange, type OverviewPreset } from "./period";

function extractNonProductiveValues(stats: DashboardStats | null): number[] {
  const breakdown = stats?.nonProductiveBreakdown;
  return [
    breakdown?.gantiOrderA ?? 0,
    breakdown?.repairB ?? 0,
    breakdown?.materialTungguC ?? 0,
    breakdown?.operatorD ?? 0,
    breakdown?.maintenanceE ?? 0,
    breakdown?.checkingF ?? 0,
  ];
}

/** Halaman ringkasan produksi: filter periode, KPI utama, grafik analisis, dan aktivitas terbaru. */
export function OverviewDashboard() {
  const { user } = useSession();
  const { setFilter, setModuleCounts, setLoading: setBadgeLoading } = useDashboardFilter() ?? {
    setFilter: () => {},
    setModuleCounts: () => {},
    setLoading: () => {},
  };

  const areas = useMemo(() => allowedAreas(user), [user]);
  const scopedOnly = areas.length === 1 ? areas[0] : null;
  const isForeman = Boolean(scopedOnly);

  const [preset, setPreset] = useState<OverviewPreset>("30d");
  const [applied, setApplied] = useState(() => overviewPresetRange("30d"));
  const [draftFrom, setDraftFrom] = useState(() => overviewPresetRange("30d").dateFrom);
  const [draftTo, setDraftTo] = useState(() => overviewPresetRange("30d").dateTo);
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
      setModuleCounts(data.moduleCounts ?? null);
      setFilter({
        dateFrom: applied.dateFrom,
        dateTo: applied.dateTo,
        label: applied.dateFrom
          ? `${formatPeriodLabel(applied.dateFrom)} – ${formatPeriodLabel(applied.dateTo)}`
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

  // Refresh otomatis setiap 30 detik khusus statistik ringkasan.
  useEffect(() => {
    const timer = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const dirty = draftFrom !== applied.dateFrom || draftTo !== applied.dateTo;
  const invalid = Boolean(draftFrom && draftTo && draftFrom > draftTo);

  function applyPreset(next: OverviewPreset) {
    setPreset(next);
    const range = overviewPresetRange(next);
    setDraftFrom(range.dateFrom);
    setDraftTo(range.dateTo);
    setApplied(range);
    setLoading(true);
    setBadgeLoading(true);
  }

  const foremanModuleKey = useMemo(
    () =>
      scopedOnly
        ? Object.keys(OVERVIEW_MODULE_LABELS).find(
            (key) => OVERVIEW_MODULE_LABELS[key] === AREA_LABELS[scopedOnly],
          ) ?? null
        : null,
    [scopedOnly],
  );

  const chartKeys = useMemo(
    () => (foremanModuleKey ? [foremanModuleKey] : Object.keys(OVERVIEW_MODULE_LABELS)),
    [foremanModuleKey],
  );
  const chartLabels = useMemo(
    () => chartKeys.map((key) => OVERVIEW_MODULE_LABELS[key]),
    [chartKeys],
  );
  const chartValues = useMemo(
    () => chartKeys.map((key) => stats?.moduleCounts?.[key] ?? 0),
    [chartKeys, stats],
  );

  const areaLabel = scopedOnly ? AREA_LABELS[scopedOnly] : null;
  const recentActivities = stats?.recentActivities ?? [];

  return (
    <div className="flex flex-col gap-5">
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
            {applied.dateFrom
              ? `${formatPeriodLabel(applied.dateFrom)} – ${formatPeriodLabel(applied.dateTo)}`
              : "Semua periode"}
          </span>
          {user?.role_name ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white">
              {user.role_name}
            </span>
          ) : null}
        </div>
      </header>

      <PeriodToolbar
        preset={preset}
        draftFrom={draftFrom}
        draftTo={draftTo}
        dirty={dirty}
        invalid={invalid}
        loading={loading}
        onPreset={applyPreset}
        onDraftFromChange={(value) => {
          setDraftFrom(value);
          setPreset("all");
        }}
        onDraftToChange={(value) => {
          setDraftTo(value);
          setPreset("all");
        }}
        onApply={() => {
          setApplied({ dateFrom: draftFrom, dateTo: draftTo });
          setLoading(true);
          setBadgeLoading(true);
        }}
      />

      {error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Lembar Kerja"
          value={stats?.totalRecords ?? 0}
          unit="Jobs"
          icon={<ClipboardList size={18} strokeWidth={1.75} />}
        />
        <MetricCard
          title="Total Finish Good (FG)"
          value={stats?.totalFinishGood ?? 0}
          unit="Pcs"
          icon={<CheckCircle2 size={18} strokeWidth={1.75} />}
        />
        <MetricCard
          title="Durasi Non-Produktif"
          value={stats?.totalNonProductiveMinutes ?? 0}
          unit="Menit"
          icon={<Clock size={18} strokeWidth={1.75} />}
        />
        {stats ? (
          <ModuleShareCard stats={stats} onlyKeys={foremanModuleKey ? [foremanModuleKey] : undefined} />
        ) : (
          <MetricCard title="Sebaran per Modul" value="-" />
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <OverviewPanel
          icon={Gauge}
          title={isForeman ? "Distribusi Pekerjaan Area Anda" : "Distribusi Pekerjaan per Modul"}
        >
          {chartValues.some((value) => value > 0) ? (
            <ModuleDistributionChart title="Distribusi Modul" labels={chartLabels} values={chartValues} />
          ) : (
            <p className="py-16 text-center text-sm text-slate-400">Belum ada data.</p>
          )}
        </OverviewPanel>

        <OverviewPanel icon={Gauge} title="Breakdown Waktu Non-Produktif (A-F)">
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
            values={extractNonProductiveValues(stats)}
          />
        </OverviewPanel>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <OverviewPanel icon={Users} title="Efisiensi Operator Terbaik">
          {stats?.topEfficiency && stats.topEfficiency.length > 0 ? (
            <TopEfficiencyChart title="Efisiensi Operator" operators={stats.topEfficiency} />
          ) : (
            <p className="py-16 text-center text-sm text-slate-400">Belum ada data.</p>
          )}
        </OverviewPanel>

        <RecentActivityPanel activities={recentActivities} />
      </div>
    </div>
  );
}
