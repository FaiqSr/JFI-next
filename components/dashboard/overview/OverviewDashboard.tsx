"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/client/auth/session";
import { getStats } from "@/lib/client/api";
import { useDashboardFilter } from "@/lib/client/hooks/dashboard-filter";
import { AREA_LABELS, allowedAreas } from "@/lib/client/config/areas";
import type { DashboardStats } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { MetricCard } from "@/components/dashboard/ui/MetricCard";
import {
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
      setError(err instanceof Error ? err.message : "Gagal memuat statistik");
    } finally {
      setLoading(false);
      setBadgeLoading(false);
    }
  }, [applied.dateFrom, applied.dateTo, scopedOnly, setFilter, setModuleCounts, setBadgeLoading]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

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

  const areaLabel = scopedOnly ? AREA_LABELS[scopedOnly] : null;
  const recentActivities = stats?.recentActivities ?? [];
  const periodLabel = applied.dateFrom
    ? `${formatPeriodLabel(applied.dateFrom)} – ${formatPeriodLabel(applied.dateTo)}`
    : "Semua periode";

  return (
    <div className="animate-rise flex flex-col gap-6">
      <ModuleHeader
        title={areaLabel ? `Ringkasan ${areaLabel}` : "Ringkasan produksi"}
        badge={user?.role_name}
        description={
          isForeman
            ? "Volume lembar kerja, output barang jadi, dan waktu non-produktif pada lini Anda"
            : "Volume lembar kerja, output barang jadi, dan waktu non-produktif lintas lini"
        }
        actions={
          <span className="font-mono text-xs tabular-nums text-neutral-500">{periodLabel}</span>
        }
      />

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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          title="Total lembar kerja"
          value={stats?.totalRecords ?? 0}
          unit="lembar"
        />
        <MetricCard
          title="Total finish good"
          value={stats?.totalFinishGood ?? 0}
          unit="pcs"
        />
        <MetricCard
          title="Durasi non-produktif"
          value={stats?.totalNonProductiveMinutes ?? 0}
          unit="menit"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <OverviewPanel
            title="Breakdown waktu non-produktif (A–F)"
            meta={`${(stats?.totalNonProductiveMinutes ?? 0).toLocaleString("id-ID")} menit`}
          >
            <NonProductiveBreakdownChart
              title="Breakdown non-produktif"
              labels={[
                "A · Ganti order",
                "B · Repair / rework",
                "C · Tunggu material",
                "D · Operator",
                "E · Maintenance",
                "F · Checking",
              ]}
              values={extractNonProductiveValues(stats)}
            />
          </OverviewPanel>
        </div>

        <div className="lg:col-span-4">
          {stats ? (
            <ModuleShareCard stats={stats} onlyKeys={foremanModuleKey ? [foremanModuleKey] : undefined} />
          ) : (
            <div className="card-panel flex h-full items-center justify-center p-5 text-sm text-neutral-400">
              Memuat sebaran modul...
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <OverviewPanel title="Efisiensi operator terbaik" meta="Top 7">
            {stats?.topEfficiency && stats.topEfficiency.length > 0 ? (
              <TopEfficiencyChart title="Efisiensi operator" operators={stats.topEfficiency} />
            ) : (
              <p className="py-16 text-center text-sm text-neutral-400">Belum ada data</p>
            )}
          </OverviewPanel>
        </div>

        <div className="lg:col-span-5">
          <RecentActivityPanel activities={recentActivities} />
        </div>
      </div>
    </div>
  );
}
