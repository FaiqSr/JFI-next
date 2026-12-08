import { aggregateTotals, mean, periodMetrics, round2, round3, totalsToMetrics } from "./metrics";
import type {
  EfficiencyMetricsRow,
  EfficiencyQuery,
  EfficiencyView,
  FlatRow,
  Totals,
} from "./types";

function collectMachineNames(rows: FlatRow[]): string[] {
  return [...new Set(rows.map((row) => row.machineName).filter((name): name is string => Boolean(name)))].sort();
}

function toMetricsRow(
  base: {
    entityKey: string;
    name: string;
    identity: string;
    operatorId: number | null;
    date: string | null;
    machineKey: string | null;
    machineName: string | null;
    machineNames: string[];
  },
  totals: Totals,
): EfficiencyMetricsRow {
  return { ...base, ...totalsToMetrics(totals) };
}

function compareEntityRows(a: EfficiencyMetricsRow, b: EfficiencyMetricsRow): number {
  return (
    (a.date ?? a.name).localeCompare(b.date ?? b.name) ||
    a.entityKey.localeCompare(b.entityKey) ||
    (a.machineKey ?? "").localeCompare(b.machineKey ?? "")
  );
}

/** Mengelompokkan `FlatRow` dan menghasilkan baris metrik sesuai view (`entities`, `daily`, atau `recap`). */
export function groupRows(
  flat: FlatRow[],
  query: EfficiencyQuery,
  view: EfficiencyView,
): EfficiencyMetricsRow[] {
  if (view === "daily") return buildDailyRows(flat, query);
  if (view === "recap") return buildRecapRows(flat, query);
  return buildEntityRows(flat, query);
}

function buildEntityRows(flat: FlatRow[], query: EfficiencyQuery): EfficiencyMetricsRow[] {
  const groups = new Map<string, FlatRow[]>();
  for (const row of flat) {
    const key = query.entity === "operator" ? row.operatorKey : row.machineKey;
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  const rowsOut: EfficiencyMetricsRow[] = [];
  for (const [key, rows] of groups) {
    const totals = periodMetrics(rows);
    if (query.entity === "operator") {
      rowsOut.push(
        toMetricsRow(
          {
            entityKey: key,
            name: rows[0].operatorName || "Tanpa Nama",
            identity: key.split(":")[1] ?? "unknown",
            operatorId: rows[0].operatorId,
            date: null,
            machineKey: null,
            machineName: null,
            machineNames: collectMachineNames(rows),
          },
          totals,
        ),
      );
    } else {
      rowsOut.push(
        toMetricsRow(
          {
            entityKey: key,
            name: rows[0].machineName ?? "Tanpa Mesin",
            identity: "machine",
            operatorId: null,
            date: null,
            machineKey: key,
            machineName: rows[0].machineName,
            machineNames: collectMachineNames(rows),
          },
          totals,
        ),
      );
    }
  }

  return rowsOut.sort(compareEntityRows);
}

function buildDailyRows(flat: FlatRow[], query: EfficiencyQuery): EfficiencyMetricsRow[] {
  const entityKey = query.entityKey ?? "";
  const filtered = flat.filter((row) => {
    const key = query.entity === "operator" ? row.operatorKey : row.machineKey;
    if (key !== entityKey) return false;
    if (query.machineKey && row.machineKey !== query.machineKey) return false;
    return true;
  });

  const groups = new Map<string, FlatRow[]>();
  for (const row of filtered) {
    const list = groups.get(row.date);
    if (list) list.push(row);
    else groups.set(row.date, [row]);
  }

  const rowsOut: EfficiencyMetricsRow[] = [];
  for (const [date, rows] of groups) {
    const totals = aggregateTotals(rows);
    const daily = periodMetrics(rows);
    totals.productivity = daily.productivity;
    totals.efficiency = daily.efficiency;
    rowsOut.push(
      toMetricsRow(
        {
          entityKey,
          name: query.entity === "operator" ? rows[0].operatorName : (rows[0].machineName ?? "Tanpa Mesin"),
          identity: query.entity,
          operatorId: query.entity === "operator" ? rows[0].operatorId : null,
          date,
          machineKey: query.machineKey ?? null,
          machineName: rows[0].machineName,
          machineNames: collectMachineNames(rows),
        },
        totals,
      ),
    );
  }

  return rowsOut.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

function buildRecapRows(flat: FlatRow[], query: EfficiencyQuery): EfficiencyMetricsRow[] {
  const groups = new Map<string, FlatRow[]>();
  for (const row of flat) {
    const key = query.entity === "operator" ? `${row.operatorKey}|${row.machineKey}` : row.machineKey;
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  const rowsOut: EfficiencyMetricsRow[] = [];
  for (const [key, rows] of groups) {
    const totals = periodMetrics(rows);
    if (query.entity === "operator") {
      rowsOut.push(
        toMetricsRow(
          {
            entityKey: key,
            name: rows[0].operatorName || "Tanpa Nama",
            identity: "operator",
            operatorId: rows[0].operatorId,
            date: null,
            machineKey: rows[0].machineKey,
            machineName: rows[0].machineName,
            machineNames: collectMachineNames(rows),
          },
          totals,
        ),
      );
    } else {
      rowsOut.push(
        toMetricsRow(
          {
            entityKey: key,
            name: rows[0].machineName ?? "Tanpa Mesin",
            identity: "machine",
            operatorId: null,
            date: null,
            machineKey: key,
            machineName: rows[0].machineName,
            machineNames: collectMachineNames(rows),
          },
          totals,
        ),
      );
    }
  }

  return rowsOut.sort(compareEntityRows);
}

function matchesDate(date: string | null, needle: string): boolean {
  if (!date) return false;
  if (date.toLowerCase().includes(needle)) return true;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(needle);
  if (match) {
    const iso = `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
    return date === iso;
  }
  return false;
}

/** Menyaring baris berdasarkan nama entitas/mesin (entities/recap) atau tanggal (daily). */
export function applySearch(
  rows: EfficiencyMetricsRow[],
  query: EfficiencyQuery,
  view: EfficiencyView,
): EfficiencyMetricsRow[] {
  const search = (query.search ?? "").trim();
  if (!search) return rows;
  const needle = search.toLowerCase();

  if (view === "daily") return rows.filter((row) => matchesDate(row.date, needle));
  return rows.filter(
    (row) =>
      row.name.toLowerCase().includes(needle) ||
      row.machineNames.some((machine) => machine.toLowerCase().includes(needle)),
  );
}

/** Ringkasan footer recap: capacity dijumlahkan per baris, persentase dirata-rata per baris. */
export function recapFooter(flat: FlatRow[], query: EfficiencyQuery): Totals {
  const rows = buildRecapRows(flat, query);
  const totals = periodMetrics(flat);
  const capacities = rows.map((row) => row.capacity);
  totals.capacity =
    capacities.length > 0 && capacities.every((capacity) => capacity !== null)
      ? round2(capacities.reduce((acc, current) => acc + (current ?? 0), 0))
      : null;
  totals.productivity = mean(rows.map((row) => row.productivity ?? 0));
  totals.efficiency = mean(rows.map((row) => row.efficiency ?? 0));
  totals.timeEfficiency =
    totals.workMinutes > 0 ? round3((totals.productionMinutes * 100) / totals.workMinutes) : null;
  return totals;
}
