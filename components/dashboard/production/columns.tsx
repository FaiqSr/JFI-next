"use client";

import { minutesToHours } from "@/lib/client/format/time";
import type { ProductionRecord } from "@/lib/client/types";
import type { DataTableColumn } from "@/components/dashboard/table/DataTable";

function TimeCell({ value }: { value: unknown }) {
  const total = Number(value ?? 0) || 0;
  return (
    <span className="tabular-nums">
      {total > 0 ? `${total} menit` : "-"}
      {total > 0 ? <span className="text-slate-400"> · {minutesToHours(total)}</span> : null}
    </span>
  );
}

/** Mengambil tanggal `YYYY-MM-DD` dari timestamp `createdAt` atau `tanggal`. */
function extractDate(row: ProductionRecord): string {
  const raw = (row.createdAt ?? row.created_at ?? row.tanggal) as string | undefined;
  if (!raw) return "-";
  const value = String(raw);
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? match[1] : value;
}

/** Kolom tanggal utama beserta rentang jam mulai–selesai entri. */
export function timeColumn(): DataTableColumn<ProductionRecord> {
  return {
    key: "createdAt",
    header: "Tanggal",
    render: (row) => (
      <div className="flex flex-col">
        <span className="font-semibold text-slate-800">{extractDate(row)}</span>
        <span className="text-[11px] tabular-nums text-slate-400">
          {row.timeStart ? `${String(row.timeStart)} – ${String(row.timeEnd ?? "")}` : "-"}
        </span>
      </div>
    ),
  };
}

/** Kolom ringkasan total menit non-produktif (A–F). */
export function stopColumn(): DataTableColumn<ProductionRecord> {
  return {
    key: "totalStop",
    header: "Total Stop",
    render: (row) => <TimeCell value={totalStopMinutes(row)} />,
  };
}

export function totalStopMinutes(row: ProductionRecord): number {
  return (
    (Number(row.gantiOrderA ?? 0) || 0) +
    (Number(row.repairB ?? 0) || 0) +
    (Number(row.materialTungguC ?? 0) || 0) +
    (Number(row.operatorD ?? 0) || 0) +
    (Number(row.maintenanceE ?? 0) || 0) +
    (Number(row.checkingF ?? 0) || 0)
  );
}

/** Pembangun teks jam total stop untuk tabel produksi Ring/SE/GNM. */
export function rowMinutes(row: ProductionRecord): string {
  return minutesToHours(totalStopMinutes(row));
}
