"use client";

import { ChevronLeft, ChevronRight, RefreshCw, Table2 } from "lucide-react";
import { formatDateId } from "@/lib/client/format/date";
import { formatNumber } from "@/lib/client/format/number";
import type { EfficiencyResponse } from "@/lib/client/types";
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

      <div className="overflow-x-auto" role="region" aria-label="Tabel laporan efisiensi" tabIndex={0}>
        <table className="w-max min-w-full border-collapse text-sm tabular-nums">
          <thead className="bg-slate-50 text-left">
            <tr>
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
              <tr>
                <td className="p-10 text-center text-slate-500" colSpan={colSpan} role="status">
                  <span className="inline-flex items-center gap-2">
                    <RefreshCw size={14} className="animate-spin" />
                    Memuat laporan...
                  </span>
                </td>
              </tr>
            ) : !report?.data.length ? (
              <tr>
                <td className="p-10 text-center text-slate-400" colSpan={colSpan}>
                  Tidak ada data sesuai filter.
                </td>
              </tr>
            ) : (
              report.data.map((row, index) => (
                <tr
                  className="border-t border-slate-100 hover:bg-slate-50"
                  key={`${row.entityKey}/${row.machineKey}/${row.date}/${index}`}
                >
                  {hasSelection ? (
                    <th scope="row" className="table-cell whitespace-nowrap text-left">
                      {formatDateId(row.date)}
                    </th>
                  ) : (
                    <>
                      <td className="table-cell tabular-nums text-slate-400">
                        {(page - 1) * pageSize + index + 1}
                      </td>
                      <th scope="row" className="table-cell whitespace-nowrap text-left font-bold text-slate-900">
                        {row.name}
                      </th>
                      {entity === "operator" ? (
                        <td className="table-cell text-slate-500">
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

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-slate-200 bg-slate-50 px-5 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p role="status" className="tabular-nums text-slate-600">
            {report
              ? `${formatNumber(report.pagination.total)} baris · Halaman ${page} / ${totalPages}`
              : "-"}
          </p>
          <label className="flex items-center gap-2">
            <span className="field-label">Baris</span>
            <select
              value={pageSize}
              className="h-9 cursor-pointer rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-700 outline-none transition-colors focus:border-slate-500"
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
            className="btn btn-secondary btn-default"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            <ChevronLeft size={14} />
            Sebelumnya
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-default"
            disabled={loading || !report || page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Berikutnya
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
