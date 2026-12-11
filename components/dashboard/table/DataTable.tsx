"use client";

import { useMemo } from "react";
import { ArrowUpDown, ChevronUp, Eye, Pencil, Trash2 } from "lucide-react";
import { formatDateId } from "@/lib/client/format/date";
import { ActiveFilterChips, type FilterChipItem } from "@/components/dashboard/filters/ActiveFilterChips";
import { TableEmptyState } from "@/components/dashboard/filters/TableEmptyState";
import { TableSkeletonRows } from "@/components/dashboard/filters/TableSkeletonRows";
import type { DataTableProps } from "./types";
import { useDataTable } from "./useDataTable";
import { TableToolbar } from "./TableToolbar";
import { TablePagination } from "./TablePagination";

export type { DataTableColumn, DataTableFilterParams, DataTableServerConfig } from "./types";

export function DataTable<T extends Record<string, unknown>>({
  columns,
  server,
  rowKey = (row) => String(row.id ?? ""),
  onDetail,
  onEdit,
  onDelete,
  canEdit = false,
  canDelete = false,
  reloadToken = 0,
  emptyText = "Tidak ada data yang ditemukan",
  withDateFilter = true,
  withSearch = true,
  withQuickFilter = false,
  withShiftFilter = false,
  withRejectFilter = false,
  productOptions,
  syncUrl = true,
  title = "Data",
  subtitle,
  eyebrow,
  hideHeader = false,
  searchPlaceholder = "Cari...",
  jobDescOptions,
  onTotalChange,
  onRowsChange,
  onExport,
}: DataTableProps<T>) {
  const table = useDataTable({
    columns,
    server,
    title,
    reloadToken,
    syncUrl,
    onTotalChange,
    onRowsChange,
    onExport,
  });

  const actionsColumn = Boolean(onDetail || onEdit || onDelete);
  const total = table.pagination.total;
  const totalPages = Math.max(1, table.pagination.totalPages);
  const colSpan = columns.length + (actionsColumn ? 2 : 1);

  const chips = useMemo<FilterChipItem[]>(() => {
    const items: FilterChipItem[] = [];
    if (table.search) {
      items.push({
        id: "search",
        label: "Cari",
        value: table.search,
        onRemove: table.clearSearch,
      });
    }
    if (table.dateFrom || table.dateTo) {
      const rangeLabel =
        table.dateFrom && table.dateTo
          ? table.dateFrom === table.dateTo
            ? formatDateId(table.dateFrom)
            : `${formatDateId(table.dateFrom)} – ${formatDateId(table.dateTo)}`
          : table.dateFrom
            ? `Dari ${formatDateId(table.dateFrom)}`
            : `Sampai ${formatDateId(table.dateTo)}`;
      items.push({
        id: "date-range",
        label: "Tanggal",
        value: rangeLabel,
        onRemove: () => table.updateDateRange("", ""),
      });
    }
    if (table.shift !== undefined) {
      items.push({
        id: "shift",
        label: "Shift",
        value: `Shift ${table.shift}`,
        onRemove: () => table.updateShift(undefined),
      });
    }
    if (table.hasReject) {
      items.push({
        id: "has-reject",
        label: "Kualitas",
        value: "Ada reject",
        onRemove: () => table.updateHasReject(false),
      });
    }
    for (const jd of table.jobDesc) {
      const opt = jobDescOptions?.find((o) => o.value === jd);
      items.push({
        id: `jd-${jd}`,
        label: "Job Desc",
        value: opt?.label ?? jd,
        onRemove: () => table.updateJobDesc(table.jobDesc.filter((v) => v !== jd)),
      });
    }
    for (const prod of table.productName) {
      const opt = productOptions?.find((o) => o.value === prod);
      items.push({
        id: `prod-${prod}`,
        label: "Produk",
        value: opt?.label ?? prod,
        onRemove: () => table.updateProductName(table.productName.filter((v) => v !== prod)),
      });
    }
    return items;
  }, [table, jobDescOptions, productOptions]);

  return (
    <div className="card-panel overflow-hidden" aria-busy={table.loading}>
      {!hideHeader ? (
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-neutral-200/80 px-5 py-4">
          <div className="min-w-0">
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <h2 className="text-base font-medium text-neutral-900">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-sm text-neutral-500">{subtitle}</p> : null}
          </div>
          <span className="font-mono text-xs tabular-nums text-neutral-500">
            {total.toLocaleString("id-ID")} data
          </span>
        </div>
      ) : null}

      <TableToolbar
        withQuickFilter={withQuickFilter}
        withDateFilter={withDateFilter}
        withSearch={withSearch}
        withShiftFilter={withShiftFilter}
        withRejectFilter={withRejectFilter}
        searchPlaceholder={searchPlaceholder}
        searchInput={table.searchInput}
        onSearchChange={table.setSearchInput}
        onClearSearch={table.clearSearch}
        dateFrom={table.dateFrom}
        dateTo={table.dateTo}
        invalidDateRange={table.invalidDateRange}
        onDateRangeChange={table.updateDateRange}
        activePreset={table.activePreset}
        onApplyPreset={table.applyQuickPreset}
        jobDescOptions={jobDescOptions}
        jobDesc={table.jobDesc}
        onJobDescChange={table.updateJobDesc}
        productOptions={productOptions}
        productName={table.productName}
        onProductNameChange={table.updateProductName}
        shift={table.shift}
        onShiftChange={table.updateShift}
        hasReject={table.hasReject}
        onHasRejectChange={table.updateHasReject}
        activeFilterCount={table.activeFilterCount}
        onResetAll={table.resetAllFilters}
        exporting={table.exporting}
        onExport={() => void table.handleExport()}
      />

      <ActiveFilterChips
        chips={chips}
        onResetAll={table.resetAllFilters}
        resultSummary={
          table.loading ? "Memuat..." : `${total.toLocaleString("id-ID")} data ditemukan`
        }
      />

      {table.error ? (
        <div className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700" role="alert">
          {table.error}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-190 border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-200/80 bg-neutral-50">
              <th className="table-header w-12">No</th>
              {columns.map((col) => {
                const isSorted = table.sortKey === col.key;
                const sortable = col.sortable !== false;
                return (
                  <th
                    key={col.key}
                    onClick={() => table.handleSort(col.key, col.sortable)}
                    className={`table-header ${sortable ? "cursor-pointer select-none hover:text-neutral-900" : ""}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="whitespace-nowrap">{col.header}</span>
                      {sortable ? (
                        isSorted ? (
                          <ChevronUp
                            size={13}
                            strokeWidth={1.5}
                            className={`text-neutral-900 transition-transform ${table.sortAsc ? "" : "rotate-180"}`}
                          />
                        ) : (
                          <ArrowUpDown size={13} strokeWidth={1.5} className="text-neutral-300" />
                        )
                      ) : null}
                    </div>
                  </th>
                );
              })}
              {actionsColumn ? <th className="table-header w-32 text-center">Aksi</th> : null}
            </tr>
          </thead>
          <tbody>
            {table.loading ? (
              <TableSkeletonRows colSpan={colSpan} />
            ) : table.displayRows.length === 0 ? (
              <TableEmptyState
                colSpan={colSpan}
                hasActiveFilters={table.activeFilterCount > 0}
                emptyTitle={emptyText}
                onResetFilters={table.resetAllFilters}
              />
            ) : (
              table.displayRows.map((row, index) => (
                <tr
                  key={rowKey(row)}
                  className="border-b border-neutral-100 transition-colors duration-100 hover:bg-neutral-50"
                >
                  <td className="table-cell font-mono text-xs tabular-nums text-neutral-400">
                    {(table.page - 1) * table.pageSize + index + 1}
                  </td>
                  {columns.map((col) => (
                    <td key={col.key} className={`table-cell whitespace-nowrap ${col.className ?? ""}`}>
                      {col.render ? col.render(row) : String(row[col.key] ?? "-")}
                    </td>
                  ))}
                  {actionsColumn ? (
                    <td className="table-cell">
                      <div className="flex items-center justify-center gap-1.5">
                        {onDetail ? (
                          <button type="button" onClick={() => onDetail(row)} className="btn btn-soft btn-compact">
                            <Eye size={13} strokeWidth={1.5} />
                            Detail
                          </button>
                        ) : null}
                        {onEdit && canEdit ? (
                          <button type="button" onClick={() => onEdit(row)} className="btn btn-soft btn-compact">
                            <Pencil size={13} strokeWidth={1.5} />
                            Edit
                          </button>
                        ) : null}
                        {onDelete && canDelete ? (
                          <button type="button" onClick={() => onDelete(row)} className="btn btn-danger btn-compact">
                            <Trash2 size={13} strokeWidth={1.5} />
                            Hapus
                          </button>
                        ) : null}
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <TablePagination
        page={table.page}
        pageSize={table.pageSize}
        total={total}
        totalPages={totalPages}
        loading={table.loading}
        onPageChange={table.setPage}
        onPageSizeChange={(nextSize) => {
          table.setPageSize(nextSize);
          table.setPage(1);
        }}
      />
    </div>
  );
}
