"use client";

import { formatNumber } from "@/lib/client/format/number";
import type { EfficiencyMetrics } from "@/lib/client/types";

export interface EfficiencyColumn {
  key: keyof EfficiencyMetrics;
  label: string;
  time?: boolean;
  percent?: boolean;
}

const STOP_COLUMNS: EfficiencyColumn[] = (["a", "b", "c", "d", "e", "f"] as const).map((key) => ({
  key,
  label: key.toUpperCase(),
  time: true,
}));

export function getEfficiencyColumns(
  entity: "machine" | "operator",
  isHours: boolean,
): EfficiencyColumn[] {
  const columns: EfficiencyColumn[] = [];
  if (!isHours) columns.push({ key: "workMinutes", label: "Menit Kerja", time: true });
  columns.push(...STOP_COLUMNS);
  columns.push({ key: "totalStop", label: "Total Stop", time: true });
  if (isHours) columns.push({ key: "workMinutes", label: "Jam Kerja", time: true });
  columns.push({ key: "productionMinutes", label: "Jam Produksi", time: true });
  if (!isHours) columns.push({ key: "timeEfficiency", label: "Eff Jam Produksi", percent: true });
  columns.push({ key: "quantity", label: "Hasil Produksi" });
  if (entity === "operator" || isHours) columns.push({ key: "capacity", label: "Kapasitas" });
  columns.push({
    key: entity === "machine" && isHours ? "recondition" : "reject",
    label: entity === "machine" && isHours ? "Recondisi" : "Reject",
  });
  if (isHours) columns.push({ key: "timeEfficiency", label: "Eff Jam Produksi", percent: true });
  columns.push({ key: "productivity", label: "Produktivitas", percent: true });
  columns.push({ key: "efficiency", label: "Efisiensi", percent: true });
  return columns;
}

export function formatEfficiencyCell(
  metrics: EfficiencyMetrics,
  column: EfficiencyColumn,
  isHours: boolean,
): string {
  const raw = metrics[column.key];
  if (raw === null || raw === undefined) return "-";
  const divider = isHours && column.time ? 60 : 1;
  return `${formatNumber(Number(raw) / divider, column.percent ? 3 : 2)}${column.percent ? "%" : ""}`;
}
