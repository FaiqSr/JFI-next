"use client";

import { formatDateId } from "@/lib/client/format/date";

export type OverviewPreset = "today" | "7d" | "30d" | "90d" | "month" | "all";

export const OVERVIEW_PRESETS: { id: OverviewPreset; label: string }[] = [
  { id: "today", label: "Hari Ini" },
  { id: "7d", label: "7 Hari" },
  { id: "30d", label: "30 Hari" },
  { id: "90d", label: "90 Hari" },
  { id: "month", label: "Bulan Ini" },
  { id: "all", label: "Semua" },
];

export function overviewPresetRange(preset: OverviewPreset): { dateFrom: string; dateTo: string } {
  const today = new Date();
  const to = today.toISOString().slice(0, 10);
  switch (preset) {
    case "today":
      return { dateFrom: to, dateTo: to };
    case "7d":
      return { dateFrom: new Date(today.getTime() - 6 * 864e5).toISOString().slice(0, 10), dateTo: to };
    case "30d":
      return { dateFrom: new Date(today.getTime() - 29 * 864e5).toISOString().slice(0, 10), dateTo: to };
    case "90d":
      return { dateFrom: new Date(today.getTime() - 89 * 864e5).toISOString().slice(0, 10), dateTo: to };
    case "month":
      return { dateFrom: `${to.slice(0, 7)}-01`, dateTo: to };
    case "all":
      return { dateFrom: "", dateTo: "" };
  }
}

export function formatPeriodLabel(value: string): string {
  return value ? formatDateId(value) : "Semua periode";
}
