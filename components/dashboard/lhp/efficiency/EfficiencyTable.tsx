"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Table2 } from "lucide-react";
import { formatDateId } from "@/lib/client/format/date";
import { formatNumber } from "@/lib/client/format/number";
import type { EfficiencyResponse } from "@/lib/client/types";
import { TableEmptyState } from "@/components/dashboard/filters/TableEmptyState";
import { TableSkeletonRows } from "@/components/dashboard/filters/TableSkeletonRows";
import { formatEfficiencyCell, type EfficiencyColumn } from "./columns";

export function EfficiencyTable({
  entity,
  recap,
  isHours,
  hasSelection,
  selectionName,
  columns,
  report,
  loading,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onSelectEntity,
  chips,
  hasActiveFilters = false,
  onResetFilters,
}: {
  entity: "machine" | "operator";
  recap: boolean;
  isHours: boolean;
  hasSelection: boolean;
  selectionName?: string;
  columns: EfficiencyColumn[];
  report: EfficiencyResponse | null;
  loading: boolean;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onSelectEntity: (selection: { entityKey: string; name: string }) => void;
  chips?: ReactNode;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
}) {
  const entityLabel = entity === "machine" ? "Mesin" : "Operator";
  const totalPages = report?.pagination.totalPages ?? 1;
  const identityColumns = hasSelection ? 1 : entity === "operator" ? 3 : 2;
  const colSpan = identityColumns + columns.length + (hasSelection ? 0 : 1);

  return (
    <div className="card-panel overflow-hidden" aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-neutral-200/80 bg-neutral-50/70 px-5 py-3">
        <div className="flex items-center gap-2">
          <Table2 size={14} strokeWidth={1.5} className="text-neutral-400" />
          <h3 className="text-sm font-medium text-neutral-900">
            {hasSelection
              ? `Rincian harian · ${selectionName}`
              : recap
                ? `Rekap efisiensi ${entityLabel.toLowerCase()}`
                : `Tabel efisiensi ${entityLabel.toLowerCase()}`}
          </h3>
        </div>
        <p className="text-xs text-neutral-500">{isHours ? "Satuan waktu: jam" : "Satuan waktu: menit"}</p>
      </div>

      {chips}

      <div className="overflow-x-auto" role="region" aria-label="Tabel laporan efisiensi" tabIndex={0}>
        <table className="w-max min-w-full border-collapse text-sm tabular-nums">
          <thead className="bg-neutral-50 text-left">
            <tr className="border-b border-neutral-200/80">
              {hasSelection ? (
                <th scope="col" className="table-header sticky top-0 z-10">
                  Tanggal
                </th>
              ) : (
                <>
                  <th scope="col" className="table-header sticky top-0 z-10 w-12">
                    No.
                  </th>
                  <th scope="col" className="table-header sticky top-0 z-10">
                    {entity === "machine" ? "Mesin / Proses" : "Nama Operator"}
                  </th>
                  {entity === "operator" ? (
                    <th scope="col" className="table-header sticky top-0 z-10">
                      MC / Proses
                    </th>
                  ) : null}
                </>
              )}
              {columns.map((col, index) => (
                <th
                  scope="col"
                  key={`${col.key}-${col.label}-${index}`}
                  className="table-header sticky top-0 z-10 whitespace-nowrap text-right"
                >
                  {col.label}
                </th>
              ))}
              {!hasSelection ? (
                <th scope="col" className="table-header sticky top-0 z-10 text-right">
                  Aksi
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableSkeletonRows colSpan={colSpan} />
            ) : !report?.data.length ? (
              <TableEmptyState
                colSpan={colSpan}
                hasActiveFilters={hasActiveFilters}
                emptyTitle="Belum ada data efisiensi pada periode ini."
                onResetFilters={onResetFilters}
              />
            ) : (
              report.data.map((row, index) => (
                <tr
                  className="border-t border-neutral-100 hover:bg-neutral-50"
                  key={`${row.entityKey}/${row.machineKey}/${row.date}/${index}`}
                >
                  {hasSelection ? (
                    <th scope="row" className="table-cell whitespace-nowrap text-left font-medium text-neutral-900">
                      {formatDateId(row.date)}
                    </th>
                  ) : (
                    <>
                      <td className="table-cell font-mono text-xs tabular-nums text-neutral-400">
                        {(page - 1) * pageSize + index + 1}
                      </td>
                      <th scope="row" className="table-cell whitespace-nowrap text-left font-medium text-neutral-900">
                        {row.name}
                      </th>
                      {entity === "operator" ? (
                        <td className="table-cell text-neutral-500">
                          {row.machineName ?? row.machineNames.join(", ")}
                        </td>
                      ) : null}
                    </>
                  )}
                  {columns.map((col, colIndex) => (
                    <td
                      key={`${col.key}-${col.label}-${colIndex}`}
                      className="table-cell whitespace-nowrap text-right tabular-nums"
                    >
                      {formatEfficiencyCell(row, col, isHours)}
                    </td>
                  ))}
                  {!hasSelection ? (
                    <td className="table-cell text-right">
                      <button
                        type="button"
                        className="btn btn-secondary btn-compact whitespace-nowrap"
                        aria-label={`Lihat detail ${row.name}`}
                        onClick={() => onSelectEntity({ entityKey: row.entityKey, name: row.name })}
                      >
                        Lihat Detail
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-neutral-200/80 bg-neutral-50/70 px-5 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p role="status" className="font-mono text-xs tabular-nums text-neutral-500">
            {report
              ? `${formatNumber(report.pagination.total)} baris · Halaman ${page} / ${totalPages}`
              : "-"}
          </p>
          <label className="flex items-center gap-2">
            <span className="field-label">Baris</span>
            <select
              value={pageSize}
              className="h-8 cursor-pointer rounded-lg border border-neutral-200 bg-white px-2 font-mono text-xs font-medium text-neutral-700 outline-none transition-colors hover:border-neutral-300 focus:border-neutral-900"
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
            >
              {[25, 50, 100].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-secondary btn-compact"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            <ChevronLeft size={14} strokeWidth={1.5} />
            Sebelumnya
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-compact"
            disabled={loading || !report || page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Berikutnya
            <ChevronRight size={14} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );
}
