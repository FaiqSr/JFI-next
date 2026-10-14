import { LHP_SUMMARY_CAP, MODULES } from "../constants";
import { timeToHHMM } from "../utils";
import { toWireTimestamp } from "../timezone";
import * as repo from "./lhp.repo";
import * as masterRepo from "./lhp-master.repo";
import { buildKodeIndex, resolveKode, type KodeIndex } from "./kode";
import { workMinutes } from "./calc";
import { resolveJoinedName } from "../operator-name";
import {
  aggregateTotals,
  machineIdentity,
  mean,
  operatorIdentity,
  periodMetrics,
  resolvePeriod,
  round2,
  round3,
  type EfficiencyQuery,
  type EfficiencyView,
  type FlatRow,
  type Totals,
} from "./efficiency";

/**
 * Efficiency report derivation utilities.
 *
 * Pure grouping/aggregation over the flat rows, plus a flat-row builder. The
 * route handlers own the query flow and pagination; these helpers are the
 * reusable machinery they call.
 */

export interface EfficiencyMetricsRow {
  entityKey: string;
  name: string;
  identity: string;
  operatorId: number | null;
  date: string | null;
  machineKey: string | null;
  machineName: string | null;
  machineNames: string[];
  workMinutes: number;
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  totalStop: number;
  productionMinutes: number;
  quantity: number;
  reject: number;
  recondition: number;
  productivity: number | null;
  efficiency: number | null;
  timeEfficiency: number | null;
  capacity: number | null;
  workDays: number;
  operatorCount: number;
}

export interface EfficiencyReport {
  data: EfficiencyMetricsRow[];
  summary: Omit<
    EfficiencyMetricsRow,
    "entityKey" | "name" | "identity" | "operatorId" | "date" | "machineKey" | "machineName" | "machineNames"
  >;
  metadata: unknown;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  period: { dateFrom: string | null; dateTo: string | null; dateBasis: string };
  unit: "minutes";
  complete: boolean;
  sourceCount: number;
  warnings: string[];
}

function num(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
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

/**
 * Optional preloaded source for `buildFlat`, letting a cross-area caller fetch
 * rows (and build the kode index) once per module instead of per area. Left
 * unset, `buildFlat` fetches the source itself for the query's area.
 */
export interface BuildFlatOptions {
  rows?: Record<string, unknown>[];
  /** A prebuilt kode index (for a non-`query.area` module). Set with `rows`. */
  index?: KodeIndex;
}

/** Builds the flat rows from source data (shared by every view). */
export async function buildFlat(
  query: EfficiencyQuery,
  period: { from?: string; to?: string },
  options?: BuildFlatOptions,
): Promise<{ flat: FlatRow[]; warnings: Set<string>; complete: boolean; sourceCount: number }> {
  const mod = repo.moduleForArea(query.area, MODULES);
  const sourceRows =
    options?.rows ??
    (await repo.batchedRows(mod, {
      area: query.area,
      dateFrom: period.from,
      dateTo: period.to,
    }));

  const warnings = new Set<string>();
  const complete = sourceRows.length <= LHP_SUMMARY_CAP;
  let rows = sourceRows;
  if (!complete) {
    warnings.add("Sumber dipotong pada batas scan; hasil mungkin tidak lengkap.");
    rows = sourceRows.slice(0, LHP_SUMMARY_CAP);
  }

  const index =
    options?.index ??
    buildKodeIndex(
      await masterRepo.kodeByArea(query.area),
      await masterRepo.aliasByArea(query.area),
    );

  const flat: FlatRow[] = [];
  for (const row of rows) {
    const resolved = resolveKode(
      {
        jobDescription: row.job_description as string,
        size: (row.size as string) ?? null,
        productName: (row.product_name as string) ?? null,
      },
      index,
    );
    if (resolved.matchStatus === "UNMATCHED") warnings.add("Sebagian baris mesin belum terpetakan.");
    if (resolved.matchStatus === "AMBIGUOUS") warnings.add("Sebagian baris mesin ambigu.");
    if (resolved.st === null) warnings.add("Sebagian baris tanpa standard time (st).");

    const operatorId =
      row.operator_id === null || row.operator_id === undefined ? null : Number(row.operator_id);
    const operatorName = resolveJoinedName(row.operator_full_name);
    const opIdentity = operatorIdentity(operatorName, operatorId, Number(row.id));
    if (opIdentity.identity === "legacy") warnings.add("Terdapat identitas operator legacy (tanpa id).");
    if (opIdentity.identity === "unknown") warnings.add("Terdapat baris tanpa identitas operator.");

    const menit = workMinutes(
      timeToHHMM(row.time_start as string),
      timeToHHMM(row.time_end as string),
    );
    const a = num(row.ganti_order_a);
    const b = num(row.repair_b);
    const c = num(row.material_tunggu_c);
    const d = num(row.operator_d);
    const e = num(row.maintenance_e);
    const f = num(row.checking_f);
    const totalStop = a + b + c + d + e + f;
    const productionMinutes = menit - totalStop;
    const quantity = num(row.finish_good_fg);
    const reject = num(row.reject);
    // H — only DJG has a `rework` column; every LHP area reads 0.
    const rework = num(row.rework);
    const shift =
      row.shift === null || row.shift === undefined ? null : Number(row.shift);

    if (a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || quantity < 0) {
      warnings.add("Terdapat nilai negatif pada data sumber.");
    }

    // ST / ST+Margin is reported to 3 decimals, and productivity is derived
    // from that same 3-decimal figure so the screen stays internally consistent.
    const stMargin = resolved.st === null ? null : round3(resolved.st);
    const productivity =
      stMargin !== null && productionMinutes > 0
        ? ((quantity * stMargin) / productionMinutes) * 100
        : 0;
    const efficiency = quantity > 0 ? productivity : 0;

    const createdAt =
      row.created_at instanceof Date
        ? toWireTimestamp(row.created_at)
        : (row.created_at as string | null);

    flat.push({
      date: createdAt ? createdAt.slice(0, 10) : "",
      operatorKey: opIdentity.key,
      operatorId,
      operatorName,
      machineKey: machineIdentity(resolved.namaMesin).key,
      machineName: resolved.namaMesin,
      workMinutes: menit,
      a,
      b,
      c,
      d,
      e,
      f,
      totalStop,
      productionMinutes,
      quantity,
      reject,
      rework,
      shift,
      stMargin,
      productivity: round3(productivity),
      efficiency: round3(efficiency),
    });
  }

  return { flat, warnings, complete, sourceCount: rows.length };
}

/** Groups rows and produces paginated metrics rows for the requested view. */
export function groupRows(
  flat: FlatRow[],
  query: EfficiencyQuery,
  view: EfficiencyView,
): EfficiencyMetricsRow[] {
  if (view === "daily") return dailyRows(flat, query);
  if (view === "recap") return recapRows(flat, query);
  return entityRows(flat, query);
}

function machineNamesOf(rows: FlatRow[]): string[] {
  return [...new Set(rows.map((r) => r.machineName).filter((n): n is string => Boolean(n)))].sort();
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

/** `entities`: one row per machine or per operator. */
function entityRows(flat: FlatRow[], query: EfficiencyQuery): EfficiencyMetricsRow[] {
  const groups = new Map<string, FlatRow[]>();
  for (const row of flat) {
    const key = query.entity === "operator" ? row.operatorKey : row.machineKey;
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  const out: EfficiencyMetricsRow[] = [];
  for (const [key, rows] of groups) {
    const totals = periodMetrics(rows);
    if (query.entity === "operator") {
      out.push(
        toMetricsRow(
          {
            entityKey: key,
            name: rows[0].operatorName || "Tanpa Nama",
            identity: key.split(":")[1] ?? "unknown",
            operatorId: rows[0].operatorId,
            date: null,
            machineKey: null,
            machineName: null,
            machineNames: machineNamesOf(rows),
          },
          totals,
        ),
      );
    } else {
      out.push(
        toMetricsRow(
          {
            entityKey: key,
            name: rows[0].machineName ?? "Tanpa Mesin",
            identity: "machine",
            operatorId: null,
            date: null,
            machineKey: key,
            machineName: rows[0].machineName,
            machineNames: machineNamesOf(rows),
          },
          totals,
        ),
      );
    }
  }

  return out.sort(
    (a, b) =>
      (a.date ?? a.name).localeCompare(b.date ?? b.name) ||
      a.entityKey.localeCompare(b.entityKey) ||
      (a.machineKey ?? "").localeCompare(b.machineKey ?? ""),
  );
}

/** `daily`: rows for one entity (optionally one machine) across dates. */
function dailyRows(flat: FlatRow[], query: EfficiencyQuery): EfficiencyMetricsRow[] {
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

  const out: EfficiencyMetricsRow[] = [];
  for (const [date, rows] of groups) {
    const totals = aggregateTotals(rows);
    const daily = periodMetrics(rows);
    totals.productivity = daily.productivity;
    totals.efficiency = daily.efficiency;
    out.push(
      toMetricsRow(
        {
          entityKey,
          name: query.entity === "operator" ? rows[0].operatorName : (rows[0].machineName ?? "Tanpa Mesin"),
          identity: query.entity,
          operatorId: query.entity === "operator" ? rows[0].operatorId : null,
          date,
          machineKey: query.machineKey ?? null,
          machineName: rows[0].machineName,
          machineNames: machineNamesOf(rows),
        },
        totals,
      ),
    );
  }

  return out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

/** `recap`: one row per machine or per operator–machine pair. */
function recapRows(flat: FlatRow[], query: EfficiencyQuery): EfficiencyMetricsRow[] {
  const groups = new Map<string, FlatRow[]>();
  for (const row of flat) {
    const key = query.entity === "operator" ? `${row.operatorKey}|${row.machineKey}` : row.machineKey;
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  const out: EfficiencyMetricsRow[] = [];
  for (const [key, rows] of groups) {
    const totals = periodMetrics(rows);
    if (query.entity === "operator") {
      out.push(
        toMetricsRow(
          {
            entityKey: key,
            name: rows[0].operatorName || "Tanpa Nama",
            identity: "operator",
            operatorId: rows[0].operatorId,
            date: null,
            machineKey: rows[0].machineKey,
            machineName: rows[0].machineName,
            machineNames: machineNamesOf(rows),
          },
          totals,
        ),
      );
    } else {
      out.push(
        toMetricsRow(
          {
            entityKey: key,
            name: rows[0].machineName ?? "Tanpa Mesin",
            identity: "machine",
            operatorId: null,
            date: null,
            machineKey: key,
            machineName: rows[0].machineName,
            machineNames: machineNamesOf(rows),
          },
          totals,
        ),
      );
    }
  }

  return out.sort(
    (a, b) =>
      (a.date ?? a.name).localeCompare(b.date ?? b.name) ||
      a.entityKey.localeCompare(b.entityKey) ||
      (a.machineKey ?? "").localeCompare(b.machineKey ?? ""),
  );
}

/** Search matches full entity groups (entities/recap) or dates (daily). */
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
      row.machineNames.some((m) => m.toLowerCase().includes(needle)),
  );
}

function matchesDate(date: string | null, needle: string): boolean {
  if (!date) return false;
  if (date.toLowerCase().includes(needle)) return true;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(needle);
  if (m) {
    const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return date === iso;
  }
  return false;
}

/** Recap footer: capacity summed across rows, percentages as row means. */
function recapFooter(flat: FlatRow[], query: EfficiencyQuery): Totals {
  const rows = recapRows(flat, query);
  const totals = periodMetrics(flat);
  const capacities = rows.map((r) => r.capacity);
  totals.capacity =
    capacities.length > 0 && capacities.every((c) => c !== null)
      ? round2(capacities.reduce((a, b) => a + (b ?? 0), 0))
      : null;
  totals.productivity = mean(rows.map((r) => r.productivity ?? 0));
  totals.efficiency = mean(rows.map((r) => r.efficiency ?? 0));
  totals.timeEfficiency =
    totals.workMinutes > 0 ? round3((totals.productionMinutes * 100) / totals.workMinutes) : null;
  return totals;
}

export { resolvePeriod, recapFooter };
