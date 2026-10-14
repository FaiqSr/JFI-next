import { AppError } from "../http";
import { LHP_AREAS, type LhpArea } from "../constants";
import { isValidDate, isValidMonth } from "../utils";

/**
 * Efficiency report primitives: identity keys, query parsing, period resolution,
 * and metric aggregation — ported from csServices `lib/lhp/efficiency.ts`.
 *
 * All times are in MINUTES server-side (the dashboard converts to hours).
 */

export type EntityKind = "machine" | "operator";
export type EfficiencyView = "entities" | "daily" | "recap";

export interface EfficiencyQuery {
  area: LhpArea;
  entity: EntityKind;
  month?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page: number;
  pageSize: number;
  entityKey?: string;
  machineKey?: string;
}

export function b64url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

/**
 * Identity normalisation used for the base64url keys — mirrors the reference
 * (`normalize` in csServices `lib/lhp/efficiency.ts`): NFKC, collapse
 * whitespace, trim, lowercase. Two spellings of the same name must dedupe to
 * one entity or the report double-counts operators/machines.
 */
export function identityNorm(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function decodeKey(value: string): string | null {
  try {
    return Buffer.from(value, "base64url").toString("utf8");
  } catch {
    return null;
  }
}

export interface OperatorIdentity {
  key: string;
  identity: "id" | "legacy" | "unknown";
}

export function operatorIdentity(
  name: string,
  operatorId: number | null,
  rowId: number,
): OperatorIdentity {
  if (operatorId !== null && Number.isFinite(operatorId) && operatorId > 0) {
    return { key: `operator:id:${operatorId}`, identity: "id" };
  }
  if (name && name.trim() !== "") {
    return { key: `operator:legacy:${b64url(identityNorm(name))}`, identity: "legacy" };
  }
  return { key: `operator:unknown:${rowId}`, identity: "unknown" };
}

export function machineIdentity(namaMesin: string | null): { key: string; identity: string } {
  if (namaMesin && namaMesin.trim() !== "") {
    return { key: `machine:${b64url(identityNorm(namaMesin))}`, identity: "machine" };
  }
  return { key: "machine:unknown", identity: "unknown" };
}

function clampInt(raw: string | null, min: number, max: number, fallback: number): number {
  if (raw === null) return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Validates the efficiency query and throws a combined AppError(400) on rules. */
export function parseEfficiencyQuery(
  searchParams: URLSearchParams,
  view: EfficiencyView,
): EfficiencyQuery {
  const issues: string[] = [];

  const area = (searchParams.get("area") ?? "").toUpperCase();
  if (!LHP_AREAS.includes(area as LhpArea)) {
    issues.push(`area must be one of ${LHP_AREAS.join(", ")}`);
  }

  const entity = (searchParams.get("entity") ?? "") as EntityKind;
  if (entity !== "machine" && entity !== "operator") {
    issues.push("entity must be machine or operator");
  }

  const month = searchParams.get("month") ?? undefined;
  const dateFrom = searchParams.get("dateFrom") ?? undefined;
  const dateTo = searchParams.get("dateTo") ?? undefined;

  if (month && (dateFrom || dateTo)) issues.push("month cannot be combined with dateFrom/dateTo");
  if (month && !isValidMonth(month)) issues.push("month must be YYYY-MM");
  if (dateFrom && !isValidDate(dateFrom)) {
    issues.push("dateFrom must be a valid date in YYYY-MM-DD format");
  }
  if (dateTo && !isValidDate(dateTo)) issues.push("dateTo must be a valid date in YYYY-MM-DD format");
  if (dateFrom && dateTo && dateFrom > dateTo) issues.push("dateFrom must not exceed dateTo");

  if (view === "recap" && !month) issues.push("recap requires month=YYYY-MM");
  if ((view === "entities" || view === "daily") && !month && !(dateFrom && dateTo)) {
    issues.push("Provide month or both dateFrom and dateTo");
  }

  const entityKey = searchParams.get("entityKey") ?? undefined;
  const machineKey = searchParams.get("machineKey") ?? undefined;

  if (view === "daily") {
    if (!entityKey) issues.push("entityKey is required for daily");
    else if (!entityKey.startsWith(`${entity}:`)) issues.push("entityKey must match entity");
    if (machineKey && entity !== "operator") {
      issues.push("machineKey is only valid for operator detail");
    }
    if (machineKey && !machineKey.startsWith("machine:")) {
      issues.push("machineKey must start with machine:");
    }
  } else if (entityKey || machineKey) {
    issues.push("Entity keys are only accepted by daily");
  }

  if (issues.length > 0) throw new AppError(issues.join("; "), 400);

  return {
    area: area as LhpArea,
    entity,
    month,
    dateFrom,
    dateTo,
    search: searchParams.get("search") ?? undefined,
    page: clampInt(searchParams.get("page"), 1, 1_000_000, 1),
    pageSize: clampInt(searchParams.get("pageSize"), 1, 200, 20),
    entityKey,
    machineKey,
  };
}

/** Resolves `month` to a full date range, else uses the explicit dates. */
export function resolvePeriod(query: EfficiencyQuery): { from?: string; to?: string } {
  if (query.month) {
    const [y, m] = query.month.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { from: `${query.month}-01`, to: `${query.month}-${String(last).padStart(2, "0")}` };
  }
  return { from: query.dateFrom, to: query.dateTo };
}

/* ───────────────────────────── aggregation ───────────────────────────── */

export interface FlatRow {
  date: string;
  operatorKey: string;
  operatorId: number | null;
  operatorName: string;
  machineKey: string;
  machineName: string | null;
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
  /** H — only DJG carries `rework`; every LHP area is 0. */
  rework: number;
  /** Shift number as recorded (1/2/3), null when the row has none. */
  shift: number | null;
  /** ST + margin (menit/unit) from the KODE master, null when unmatched. */
  stMargin: number | null;
  productivity: number;
  efficiency: number;
}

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

export interface Totals {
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
  /** H — DJG-only in the schema; 0 for every LHP area. */
  rework: number;
  recondition: number;
  productivity: number | null;
  efficiency: number | null;
  timeEfficiency: number | null;
  capacity: number | null;
  workDays: number;
  operatorCount: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return round3(values.reduce((a, b) => a + b, 0) / values.length);
}

export function emptyTotals(): Totals {
  return {
    workMinutes: 0, a: 0, b: 0, c: 0, d: 0, e: 0, f: 0,
    totalStop: 0, productionMinutes: 0, quantity: 0, reject: 0, rework: 0, recondition: 0,
    productivity: null, efficiency: null, timeEfficiency: null, capacity: null,
    workDays: 0, operatorCount: 0,
  };
}

function sumInto(target: Totals, row: FlatRow): void {
  for (const k of AGG_KEYS) target[k] += row[k];
  // `recondition` mirrors the legacy alias for the reject total; `rework` is
  // summed by AGG_KEYS and ignored by the efficiency screen.
  target.recondition += row.rework;
}

/**
 * Groups flat rows by date, computes daily metrics, and aggregates to totals.
 * `productivity`/`efficiency` are the MEAN of daily values; `timeEfficiency`
 * and `capacity` are recomputed from the aggregated figures.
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

    dayTotals.productivity = mean(dayRows.map((r) => r.productivity));
    dayTotals.efficiency = mean(dayRows.map((r) => r.efficiency));

    for (const k of AGG_KEYS) totals[k] += dayTotals[k];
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
  totals.productivity = mean(rows.map((r) => r.productivity));
  totals.efficiency = mean(rows.map((r) => r.efficiency));
  totals.timeEfficiency =
    totals.workMinutes > 0 ? round3((totals.productionMinutes * 100) / totals.workMinutes) : null;
  totals.capacity =
    totals.productivity !== null && totals.productivity > 0
      ? round3((totals.quantity * 100) / totals.productivity)
      : null;
  totals.workDays = new Set(rows.map((r) => r.date)).size;
  totals.operatorCount = operatorKeys.size;
  return totals;
}

export { round2, round3 };
