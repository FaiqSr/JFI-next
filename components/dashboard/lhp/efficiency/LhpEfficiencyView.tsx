"use client";

import { useMemo } from "react";
import { formatDateId, getCurrentMonth } from "@/lib/client/format/date";
import { formatNumber } from "@/lib/client/format/number";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { MetricCard } from "@/components/dashboard/ui/MetricCard";
import { ActiveFilterChips, type FilterChipItem } from "@/components/dashboard/filters/ActiveFilterChips";
import { EfficiencyFilters } from "./EfficiencyFilters";
import { EfficiencyTable } from "./EfficiencyTable";
import { useEfficiencyReport } from "./useEfficiencyReport";

export function LhpEfficiencyView({
  entity,
  recap = false,
  embedded = false,
  onEntityChange,
  onRecapChange,
}: {
  entity: "machine" | "operator";
  recap?: boolean;
  embedded?: boolean;
  onEntityChange?: (entity: "machine" | "operator") => void;
  onRecapChange?: (recap: boolean) => void;
}) {
  const reportState = useEfficiencyReport({ entity, recap });
  const entityLabel = entity === "machine" ? "Mesin" : "Operator";

  const chips = useMemo<FilterChipItem[]>(() => {
    const items: FilterChipItem[] = [];
    if (reportState.selection) {
      if (reportState.detailSearch) {
        items.push({
          id: "detail-search",
          label: "Tanggal",
          value: reportState.detailSearch,
          onRemove: reportState.clearDetailSearch,
        });
      }
      return items;
    }

    if (reportState.isCustomPeriod) {
      items.push({
        id: "period",
        label: recap ? "Bulan" : "Tanggal",
        value: recap
          ? reportState.month
          : `${formatDateId(reportState.dateFrom)} – ${formatDateId(reportState.dateTo)}`,
        onRemove: () => reportState.handleMonthChange(getCurrentMonth()),
      });
    }
    if (reportState.search) {
      items.push({
        id: "search",
        label: "Cari",
        value: reportState.search,
        onRemove: reportState.clearSearch,
      });
    }
    return items;
  }, [reportState, recap]);

  if (reportState.scope.forbidden) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Laporan LHP tidak tersedia untuk area DJG
      </p>
    );
  }

  const totalRows = reportState.report?.pagination.total ?? 0;

  return (
    <section className="flex min-w-0 flex-col gap-5">
      {!embedded ? (
        <ModuleHeader
          title={
            reportState.selection
              ? `Efisiensi ${entityLabel}: ${reportState.selection.name}`
              : `${recap ? "Rekap " : ""}Efisiensi ${entityLabel}`
          }
          description={
            reportState.isHours
              ? "Rekap satu bulan penuh dengan satuan jam"
              : "Ringkasan periode dengan satuan jam produksi dalam menit"
          }
        />
      ) : null}

      <EfficiencyFilters
        entity={entity}
        recap={recap}
        hasSelection={Boolean(reportState.selection)}
        selectionName={reportState.selection?.name}
        lockedArea={reportState.scope.lockedArea}
        area={reportState.area}
        month={reportState.month}
        dateFrom={reportState.dateFrom}
        dateTo={reportState.dateTo}
        searchInput={reportState.searchInput}
        detailInput={reportState.detailInput}
        activeFilterCount={reportState.activeFilterCount}
        invalidRange={reportState.invalidRange}
        loading={reportState.loading}
        exporting={reportState.exporting}
        canExport={Boolean(reportState.report)}
        onEntityChange={onEntityChange}
        onRecapChange={onRecapChange}
        onCloseDetail={reportState.closeDetail}
        onAreaChange={reportState.setArea}
        onMonthChange={reportState.handleMonthChange}
        onDateFromChange={reportState.handleDateFromChange}
        onDateToChange={reportState.handleDateToChange}
        onSearchInputChange={reportState.setSearchInput}
        onClearSearch={reportState.clearSearch}
        onDetailInputChange={reportState.setDetailInput}
        onClearDetailSearch={reportState.clearDetailSearch}
        onResetAll={reportState.resetAllFilters}
        onResetPage={() => reportState.setPage(1)}
        onReload={() => void reportState.load()}
        onExport={reportState.handleExport}
      />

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
        chips={
          <ActiveFilterChips
            chips={chips}
            onResetAll={reportState.resetAllFilters}
            resultSummary={
              reportState.loading
                ? "Memuat..."
                : `${totalRows.toLocaleString("id-ID")} baris ditemukan`
            }
          />
        }
        hasActiveFilters={reportState.activeFilterCount > 0}
        onResetFilters={reportState.resetAllFilters}
      />

      {reportState.report && reportState.selection ? (
        <div className="grid grid-cols-1 gap-4 sm:max-w-md sm:grid-cols-2">
          {entity === "machine" ? (
            <MetricCard
              title="Jumlah operator"
              value={formatNumber(reportState.report.summary.operatorCount)}
            />
          ) : null}
          <MetricCard
            title="Hari kerja"
            value={formatNumber(reportState.report.summary.workDays)}
            unit="hari"
          />
        </div>
      ) : null}
    </section>
  );
}
