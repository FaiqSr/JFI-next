"use client";

import { formatNumber } from "@/lib/client/format/number";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { MetricCard } from "@/components/dashboard/ui/MetricCard";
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

  if (reportState.scope.forbidden) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Laporan LHP tidak tersedia untuk area DJG
      </p>
    );
  }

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
        invalidRange={reportState.invalidRange}
        loading={reportState.loading}
        exporting={reportState.exporting}
        canExport={Boolean(reportState.report)}
        onEntityChange={onEntityChange}
        onRecapChange={onRecapChange}
        onCloseDetail={reportState.closeDetail}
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
