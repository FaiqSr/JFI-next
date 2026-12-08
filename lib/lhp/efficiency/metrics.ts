import type { EfficiencyReport, FlatRow, Totals } from "./types";

export const AGG_KEYS = [
  "workMinutes",
  "a",
  "b",
  "c",
  "d",
  "e",
  "f",
  "totalStop",
  "productionMinutes",
  "quantity",
  "reject",
  "rework",
] as const;

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return round3(values.reduce((acc, current) => acc + current, 0) / values.length);
}

export function emptyTotals(): Totals {
  return {
    workMinutes: 0,
    a: 0,
    b: 0,
    c: 0,
    d: 0,
    e: 0,
    f: 0,
    totalStop: 0,
    productionMinutes: 0,
    quantity: 0,
    reject: 0,
    rework: 0,
    recondition: 0,
    productivity: null,
    efficiency: null,
    timeEfficiency: null,
    capacity: null,
    workDays: 0,
    operatorCount: 0,
  };
}

function sumInto(target: Totals, row: FlatRow): void {
  for (const key of AGG_KEYS) target[key] += row[key];
  // `recondition` menjaga alias legacy untuk total reject pada ringkasan.
  target.recondition += row.rework;
}

/**
 * Mengelompokkan baris per tanggal, menghitung metrik harian, lalu menggabungkan totalnya.
 * `productivity` & `efficiency` adalah rata-rata harian, sedangkan `timeEfficiency`
 * dan `capacity` dihitung ulang dari angka total agregasi.
 */
export function periodMetrics(rows: FlatRow[]): Totals {
  const byDate = new Map<string, FlatRow[]>();
  for (const row of rows) {
    const list = byDate.get(row.date);
    if (list) list.push(row);
    else byDate.set(row.date, [row]);
  }

  const dailyProductivity: number[] = [];
  const dailyEfficiency: number[] = [];
  const totals = emptyTotals();
  const operatorKeys = new Set<string>();

  for (const dayRows of byDate.values()) {
    const dayTotals = emptyTotals();
    for (const row of dayRows) {
      sumInto(dayTotals, row);
      operatorKeys.add(row.operatorKey);
    }
    dayTotals.recondition = dayTotals.reject;
    dayTotals.timeEfficiency =
      dayTotals.workMinutes > 0 ? (dayTotals.productionMinutes * 100) / dayTotals.workMinutes : null;

    dayTotals.productivity = mean(dayRows.map((row) => row.productivity));
    dayTotals.efficiency = mean(dayRows.map((row) => row.efficiency));

    for (const key of AGG_KEYS) totals[key] += dayTotals[key];
    if (dayTotals.productivity !== null) dailyProductivity.push(dayTotals.productivity);
    if (dayTotals.efficiency !== null) dailyEfficiency.push(dayTotals.efficiency);
  }

  totals.recondition = totals.reject;
  totals.workDays = byDate.size;
  totals.operatorCount = operatorKeys.size;
  totals.productivity = mean(dailyProductivity);
  totals.efficiency = mean(dailyEfficiency);
  totals.timeEfficiency =
    totals.workMinutes > 0 ? round3((totals.productionMinutes * 100) / totals.workMinutes) : null;
  totals.capacity =
    totals.productivity !== null && totals.productivity > 0
      ? round3((totals.quantity * 100) / totals.productivity)
      : null;

  return totals;
}

export function aggregateTotals(rows: FlatRow[]): Totals {
  const totals = emptyTotals();
  const operatorKeys = new Set<string>();
  for (const row of rows) {
    sumInto(totals, row);
    operatorKeys.add(row.operatorKey);
  }
  totals.recondition = totals.reject;
  totals.productivity = mean(rows.map((row) => row.productivity));
  totals.efficiency = mean(rows.map((row) => row.efficiency));
  totals.timeEfficiency =
    totals.workMinutes > 0 ? round3((totals.productionMinutes * 100) / totals.workMinutes) : null;
  totals.capacity =
    totals.productivity !== null && totals.productivity > 0
      ? round3((totals.quantity * 100) / totals.productivity)
      : null;
  totals.workDays = new Set(rows.map((row) => row.date)).size;
  totals.operatorCount = operatorKeys.size;
  return totals;
}

export function totalsToMetrics(totals: Totals): EfficiencyReport["summary"] {
  return {
    workMinutes: round2(totals.workMinutes),
    a: totals.a,
    b: totals.b,
    c: totals.c,
    d: totals.d,
    e: totals.e,
    f: totals.f,
    totalStop: totals.totalStop,
    productionMinutes: round2(totals.productionMinutes),
    quantity: totals.quantity,
    reject: totals.reject,
    recondition: totals.recondition,
    productivity: totals.productivity,
    efficiency: totals.efficiency,
    timeEfficiency: totals.timeEfficiency,
    capacity: totals.capacity,
    workDays: totals.workDays,
    operatorCount: totals.operatorCount,
  };
}
