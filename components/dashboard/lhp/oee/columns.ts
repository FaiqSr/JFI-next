"use client";

import { formatNumber, formatPercent } from "@/lib/client/format/number";
import type { OeeAverage, OeeRow, OeeSummary } from "@/lib/client/types";

export interface OeeColumn {
  header: string;
  numeric?: boolean;
  percent?: boolean;
  digits?: number;
  minWidthClass?: string;
  value: (row: OeeRow | OeeSummary | OeeAverage) => number | null;
}

const pickNumber =
  (key: keyof OeeRow) =>
  (row: OeeRow | OeeSummary | OeeAverage): number | null => {
    const raw = (row as unknown as Record<string, unknown>)[key as string];
    return raw === null || raw === undefined ? null : Number(raw);
  };

/** Urutan kolom standar laporan OEE pabrik: No., Machine, A–F, waktu, kuantitas, G/H, rasio. */
export const OEE_COLUMNS: OeeColumn[] = [
  { header: "A", numeric: true, minWidthClass: "min-w-14", value: pickNumber("a") },
  { header: "B", numeric: true, minWidthClass: "min-w-14", value: pickNumber("b") },
  { header: "C", numeric: true, minWidthClass: "min-w-14", value: pickNumber("c") },
  { header: "D", numeric: true, minWidthClass: "min-w-14", value: pickNumber("d") },
  { header: "E", numeric: true, minWidthClass: "min-w-14", value: pickNumber("e") },
  { header: "F", numeric: true, minWidthClass: "min-w-14", value: pickNumber("f") },
  { header: "Total Breakdown/Setup", numeric: true, minWidthClass: "min-w-40", value: pickNumber("totalStop") },
  { header: "Loading Time", numeric: true, minWidthClass: "min-w-28", value: pickNumber("loadingTime") },
  { header: "Operating Time", numeric: true, minWidthClass: "min-w-28", value: pickNumber("operatingTime") },
  {
    header: "Standard Cycle Time",
    numeric: true,
    digits: 3,
    minWidthClass: "min-w-36",
    value: pickNumber("standardCycleTime"),
  },
  { header: "Qty Proceed", numeric: true, digits: 0, minWidthClass: "min-w-24", value: pickNumber("qtyProceed") },
  { header: "G", numeric: true, minWidthClass: "min-w-14", value: pickNumber("reject") },
  { header: "H", numeric: true, minWidthClass: "min-w-14", value: pickNumber("rework") },
  {
    header: "Total Scrap/Rework/Startup loss",
    numeric: true,
    minWidthClass: "min-w-48",
    value: pickNumber("totalScrap"),
  },
  { header: "PRODUKTIVITAS", numeric: true, percent: true, minWidthClass: "min-w-32", value: pickNumber("productivity") },
  { header: "AVAILABILITY", numeric: true, percent: true, minWidthClass: "min-w-32", value: pickNumber("availability") },
  { header: "PERFORMANCE", numeric: true, percent: true, minWidthClass: "min-w-32", value: pickNumber("performance") },
  { header: "QUALITY", numeric: true, percent: true, minWidthClass: "min-w-28", value: pickNumber("quality") },
  { header: "OEE", numeric: true, percent: true, minWidthClass: "min-w-24", value: pickNumber("oee") },
];

export const OEE_TABLE_MIN_WIDTH = "min-w-[2200px]";
export const OEE_IDENTITY_COLUMNS = 2;

export function formatOeeCell(row: OeeRow | OeeSummary | OeeAverage, column: OeeColumn): string {
  const value = column.value(row);
  if (value === null) return "-";
  if (column.percent) return formatPercent(value, column.digits ?? 2);
  return formatNumber(value, column.digits ?? 2);
}
