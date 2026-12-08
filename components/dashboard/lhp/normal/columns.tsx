"use client";

import type { ReactNode } from "react";
import { formatInteger, formatNumber, formatPercent } from "@/lib/client/format/number";
import type { LhpRow } from "@/lib/client/types";

export interface LhpNormalColumn {
  header: string;
  numeric?: boolean;
  percent?: boolean;
  minWidthClass?: string;
}

/** Urutan kolom standar lembar kerja LHP Normal pabrik. */
export const LHP_NORMAL_COLUMNS: LhpNormalColumn[] = [
  { header: "NO.", minWidthClass: "min-w-14" },
  { header: "SO", minWidthClass: "min-w-28" },
  { header: "KODE", minWidthClass: "min-w-32" },
  { header: "TANGGAL", minWidthClass: "min-w-28" },
  { header: "SHIFT", minWidthClass: "min-w-16" },
  { header: "START", minWidthClass: "min-w-20" },
  { header: "STOP", minWidthClass: "min-w-20" },
  { header: "NAMA OPERATOR", minWidthClass: "min-w-44" },
  { header: "NAMA MESIN", minWidthClass: "min-w-36" },
  { header: "PROSES PRODUKSI", minWidthClass: "min-w-44" },
  { header: "JAM KERJA", numeric: true, minWidthClass: "min-w-24" },
  { header: "MENIT", numeric: true, minWidthClass: "min-w-20" },
  { header: "A", numeric: true, minWidthClass: "min-w-16" },
  { header: "B", numeric: true, minWidthClass: "min-w-16" },
  { header: "C", numeric: true, minWidthClass: "min-w-16" },
  { header: "D", numeric: true, minWidthClass: "min-w-16" },
  { header: "E", numeric: true, minWidthClass: "min-w-16" },
  { header: "F", numeric: true, minWidthClass: "min-w-16" },
  { header: "TOTAL STOP", numeric: true, minWidthClass: "min-w-24" },
  { header: "JAM PRODUKSI", numeric: true, minWidthClass: "min-w-28" },
  { header: "OR/IR", minWidthClass: "min-w-20" },
  { header: "SIZE", minWidthClass: "min-w-20" },
  { header: "CLASS", minWidthClass: "min-w-20" },
  { header: "QTY", numeric: true, minWidthClass: "min-w-20" },
  { header: "KETERANGAN", minWidthClass: "min-w-40" },
  { header: "ST", numeric: true, minWidthClass: "min-w-20" },
  { header: "ST + Margin", numeric: true, minWidthClass: "min-w-24" },
  { header: "Reject", numeric: true, minWidthClass: "min-w-20" },
  { header: "Eff Production Ratio", numeric: true, percent: true, minWidthClass: "min-w-36" },
  { header: "Produktivitas", numeric: true, percent: true, minWidthClass: "min-w-32" },
  { header: "Eff", numeric: true, percent: true, minWidthClass: "min-w-28" },
];

export const LHP_NORMAL_TABLE_MIN_WIDTH = "min-w-[2600px]";

function formatFixed(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return value.toFixed(digits);
}

/** Merender seluruh sel baris LHP Normal sesuai urutan kolom pabrik. */
export function renderLhpNormalRowCells(row: LhpRow, rowNumber: number): ReactNode {
  const cell = (index: number, content: ReactNode, extraClass = "") => (
    <td
      key={LHP_NORMAL_COLUMNS[index]?.header ?? index}
      className={`table-cell ${LHP_NORMAL_COLUMNS[index]?.minWidthClass ?? ""} ${extraClass}`.trim()}
    >
      {content}
    </td>
  );

  return [
    cell(0, rowNumber, "font-semibold tabular-nums text-slate-400"),
    cell(1, row.soNo ?? "-", "whitespace-nowrap"),
    cell(2, row.kode ?? "-", "tabular-nums"),
    cell(3, row.tanggal ?? "-", "whitespace-nowrap"),
    cell(
      4,
      <>
        {row.shift ?? "-"}
        {row.shiftSource === "DERIVED" ? <span className="text-slate-400"> *</span> : null}
      </>,
    ),
    cell(5, row.start ?? "-", "tabular-nums"),
    cell(6, row.stop ?? "-", "tabular-nums"),
    cell(7, row.namaOperator ?? "-", "whitespace-nowrap"),
    cell(8, row.namaMesin ?? "-", "whitespace-nowrap"),
    cell(9, row.prosesProduksi || "-"),
    cell(10, formatFixed(row.jamKerja), "tabular-nums text-right"),
    cell(11, formatInteger(row.menit), "tabular-nums text-right"),
    cell(12, formatInteger(row.a), "tabular-nums text-right"),
    cell(13, formatInteger(row.b), "tabular-nums text-right"),
    cell(14, formatInteger(row.c), "tabular-nums text-right"),
    cell(15, formatInteger(row.d), "tabular-nums text-right"),
    cell(16, formatInteger(row.e), "tabular-nums text-right"),
    cell(17, formatInteger(row.f), "tabular-nums text-right"),
    cell(18, formatInteger(row.totalStop), "tabular-nums text-right"),
    cell(19, formatInteger(row.jamProduksi), "tabular-nums text-right"),
    cell(20, row.orIr ?? "-"),
    cell(21, row.size ?? "-", "tabular-nums"),
    cell(22, row.class ?? "-"),
    cell(23, formatInteger(row.qty), "tabular-nums text-right"),
    cell(24, row.timeNote ?? "-", "whitespace-nowrap"),
    cell(25, formatFixed(row.st, 3), "tabular-nums text-right"),
    cell(26, formatFixed(row.stMargin, 3), "tabular-nums text-right"),
    cell(27, formatInteger(row.reject), "tabular-nums text-right"),
    cell(28, formatPercent(row.effProductionRatio), "tabular-nums text-right"),
    cell(29, formatNumber(row.produktivitas, 3) + "%", "tabular-nums text-right"),
    cell(30, formatNumber(row.eff, 3) + "%", "tabular-nums text-right"),
  ];
}
