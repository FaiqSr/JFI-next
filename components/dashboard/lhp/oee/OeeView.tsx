"use client";

import { useMemo } from "react";
import { getCurrentMonth } from "@/lib/client/format/date";
import { formatNumber, formatPercent } from "@/lib/client/format/number";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { MetricCard } from "@/components/dashboard/ui/MetricCard";
import { ActiveFilterChips, type FilterChipItem } from "@/components/dashboard/filters/ActiveFilterChips";
import { OeeFilters } from "./OeeFilters";
import { OeeHistoryChart } from "./OeeHistoryChart";
import { OeeTable } from "./OeeTable";
import { useOeeReport } from "./useOeeReport";

export function OeeView({ embedded = false }: { embedded?: boolean }) {
  const oee = useOeeReport();

  const chips = useMemo<FilterChipItem[]>(() => {
    const items: FilterChipItem[] = [];
    if (oee.isCustomPeriod) {
      items.push({
        id: "period",
        label: "Periode",
        value: oee.mode === "month" ? oee.month : `${oee.fromMonth} – ${oee.toMonth}`,
        onRemove: () => {
          const cur = getCurrentMonth();
          oee.setMode("month");
          oee.setMonth(cur);
          oee.setFromMonth(cur);
          oee.setToMonth(cur);
          oee.setPage(1);
        },
      });
    }
    if (oee.targetStatus !== "all") {
      items.push({
        id: "target-status",
        label: "Status OEE",
        value: oee.targetStatus === "below" ? "Di bawah target" : "Memenuhi target",
        onRemove: () => {
          oee.setTargetStatus("all");
          oee.setPage(1);
        },
      });
    }
    if (oee.search) {
      items.push({
        id: "search",
        label: "Mesin",
        value: oee.search,
        onRemove: oee.clearSearch,
      });
    }
    return items;
  }, [oee]);

  if (oee.scope.forbidden) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Laporan OEE tidak tersedia untuk area DJG
      </p>
    );
  }

  const summary = oee.report?.summary;

  return (
    <section className="flex min-w-0 flex-col gap-5">
      {!embedded ? (
        <ModuleHeader
          title="Laporan OEE"
          description="Rekap Availability, Performance, Quality, dan OEE per mesin"
        />
      ) : null}

      <OeeFilters
        area={oee.area}
        lockedArea={oee.scope.lockedArea}
        canSeeAll={oee.scope.canSeeAll}
        mode={oee.mode}
        month={oee.month}
        fromMonth={oee.fromMonth}
        toMonth={oee.toMonth}
        searchInput={oee.searchInput}
        targetStatus={oee.targetStatus}
        statusCounts={oee.statusCounts}
        activeFilterCount={oee.activeFilterCount}
        invalidForm={oee.invalidForm}
        loading={oee.loading}
        exporting={oee.exporting}
        canExport={Boolean(oee.report)}
        onAreaChange={oee.setArea}
        onModeChange={oee.setMode}
        onMonthChange={oee.setMonth}
        onFromMonthChange={oee.setFromMonth}
        onToMonthChange={oee.setToMonth}
        onSearchInputChange={oee.setSearchInput}
        onClearSearch={oee.clearSearch}
        onTargetStatusChange={oee.setTargetStatus}
        onResetAll={oee.resetAllFilters}
        onResetPage={() => oee.setPage(1)}
        onReload={() => void oee.load()}
        onExport={oee.handleExport}
      />

      {summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard title="Availability" value={formatPercent(summary.availability)} />
          <MetricCard title="Performance" value={formatPercent(summary.performance)} />
          <MetricCard title="Quality" value={formatPercent(summary.quality)} />
          <MetricCard title="OEE" value={formatPercent(summary.oee)} />
        </div>
      ) : null}

      <OeeHistoryChart
        year={oee.historyYear}
        areaLabel={oee.areaLabel}
        search={oee.search}
        points={oee.history?.data ?? []}
        target={oee.history?.target ?? oee.report?.target ?? 0}
        activeMonth={oee.activeMonth}
        loading={oee.historyLoading}
        onSelectMonth={oee.selectHistoryMonth}
      />

      {oee.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {oee.error}
        </p>
      ) : null}

      {oee.report && (!oee.report.complete || oee.report.warnings.length > 0) ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <p className="font-medium">Perhatian</p>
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
        chips={
          <ActiveFilterChips
            chips={chips}
            onResetAll={oee.resetAllFilters}
            resultSummary={
              oee.loading ? "Memuat..." : `${oee.rows.length.toLocaleString("id-ID")} mesin`
            }
          />
        }
        hasActiveFilters={oee.activeFilterCount > 0}
        onResetFilters={oee.resetAllFilters}
      />
    </section>
  );
}
