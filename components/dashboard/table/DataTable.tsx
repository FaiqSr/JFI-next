"use client";

import { ArrowUpDown, ChevronUp, Eye, Pencil, Trash2 } from "lucide-react";
import type { DataTableProps } from "./types";
import { useDataTable } from "./useDataTable";
import { TableToolbar } from "./TableToolbar";
import { TablePagination } from "./TablePagination";

export type { DataTableColumn, DataTableServerConfig } from "./types";

/**
 * Panel tabel sisi server: kontrol filter/pencarian, ekspor Excel,
 * kolom dapat diurutkan, aksi baris, dan paginasi terintegrasi.
 */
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
  emptyText = "Tidak ada data yang ditemukan.",
  withDateFilter = true,
  withSearch = true,
  withQuickFilter = false,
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
    onTotalChange,
    onRowsChange,
    onExport,
  });

  const actionsColumn = Boolean(onDetail || onEdit || onDelete);
  const total = table.pagination.total;
  const totalPages = Math.max(1, table.pagination.totalPages);
  const colSpan = columns.length + 2;

  return (
    <div className="card-panel animate-rise">
      {!hideHeader ? (
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <h2 className="mt-0.5 text-base font-extrabold tracking-tight text-slate-900">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p> : null}
          </div>
          <span className="text-sm font-semibold tabular-nums text-slate-500">
            {total.toLocaleString("id-ID")} data
          </span>
        </div>
      ) : null}

      <TableToolbar
        withQuickFilter={withQuickFilter}
        withDateFilter={withDateFilter}
        withSearch={withSearch}
        searchPlaceholder={searchPlaceholder}
        searchInput={table.searchInput}
        onSearchChange={table.setSearchInput}
        dateFrom={table.dateFrom}
        dateTo={table.dateTo}
        onDateRangeChange={table.updateDateRange}
        activePreset={table.activePreset}
        onApplyPreset={table.applyQuickPreset}
        jobDescOptions={jobDescOptions}
        jobDesc={table.jobDesc}
        onJobDescChange={table.updateJobDesc}
        exporting={table.exporting}
        onExport={() => void table.handleExport()}
      />

      {table.error ? (
        <div className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700" role="alert">
          {table.error}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-190 border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="table-header w-14">No</th>
              {columns.map((col) => {
                const isSorted = table.sortKey === col.key;
                const sortable = col.sortable !== false;
                return (
                  <th
                    key={col.key}
                    onClick={() => table.handleSort(col.key, col.sortable)}
                    className={`table-header ${sortable ? "cursor-pointer select-none hover:text-slate-700" : ""}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="whitespace-nowrap">{col.header}</span>
                      {sortable ? (
                        isSorted ? (
                          <ChevronUp
                            size={12}
                            className={`text-slate-900 transition-transform ${table.sortAsc ? "" : "rotate-180"}`}
                          />
                        ) : (
                          <ArrowUpDown size={12} className="text-slate-300" />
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
            {table.loading && table.rows.length === 0 ? (
              Array.from({ length: 6 }).map((_, index) => (
                <tr key={`skeleton-${index}`} className="border-b border-slate-100">
                  <td colSpan={colSpan} className="px-4 py-3">
                    <div className="h-3.5 animate-pulse rounded-md bg-slate-100" />
                  </td>
                </tr>
              ))
            ) : table.displayRows.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="px-4 py-12 text-center text-sm text-slate-400">
                  {emptyText}
                </td>
              </tr>
            ) : (
              table.displayRows.map((row, index) => (
                <tr
                  key={rowKey(row)}
                  className="border-b border-slate-100 transition-colors duration-100 hover:bg-slate-50"
                >
                  <td className="table-cell font-semibold tabular-nums text-slate-400">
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
                            <Eye size={12} />
                            Detail
                          </button>
                        ) : null}
                        {onEdit && canEdit ? (
                          <button type="button" onClick={() => onEdit(row)} className="btn btn-soft btn-compact">
                            <Pencil size={12} />
                            Edit
                          </button>
                        ) : null}
                        {onDelete && canDelete ? (
                          <button type="button" onClick={() => onDelete(row)} className="btn btn-danger btn-compact">
                            <Trash2 size={12} />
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
