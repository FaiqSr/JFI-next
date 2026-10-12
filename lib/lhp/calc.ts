import { ST_MARGIN_DIVISOR } from "../constants";

/**
 * LHP metrics — ported from csServices `lib/lhp/calc.ts`.
 *
 * IMPORTANT: `jamProduksi` stays in MINUTES (deliberate, matches the factory
 * template). `jamKerja` is in hours. Every division is guarded to return 0
 * instead of NaN/Infinity; `null` only when the input makes the metric
 * meaningless (e.g. `stMargin` without `st`).
 */

export interface LhpMetricInput {
  timeStart: string | null | undefined;
  timeEnd: string | null | undefined;
  st: number | null | undefined;
  qty: number | null | undefined;
  gantiOrderA?: number | null;
  repairB?: number | null;
  materialTungguC?: number | null;
  operatorD?: number | null;
  maintenanceE?: number | null;
  checkingF?: number | null;
}

export interface LhpMetrics {
  menit: number;
  jamKerja: number;
  totalStop: number;
  jamProduksi: number;
  stMargin: number | null;
  effProductionRatio: number;
  produktivitas: number;
  eff: number;
}

/** Minutes between two `HH:MM`/`HH:MM:SS` values; wraps past midnight. */
export function workMinutes(
  start: string | null | undefined,
  end: string | null | undefined,
): number {
  const s = parseTimeMinutes(start);
  const e = parseTimeMinutes(end);
  if (s === null || e === null) return 0;
  return e >= s ? e - s : e + 1440 - s;
}

function parseTimeMinutes(value: string | null | undefined): number | null {
  if (!value) return null;
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(value));
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function num(value: number | null | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function computeLhpMetrics(input: LhpMetricInput): LhpMetrics {
  const menit = workMinutes(input.timeStart, input.timeEnd);
  const jamKerja = menit / 60;

  // Finish Good is deliberately NOT part of totalStop.
  const totalStop =
    num(input.gantiOrderA) +
    num(input.repairB) +
    num(input.materialTungguC) +
    num(input.operatorD) +
    num(input.maintenanceE) +
    num(input.checkingF);

  const jamProduksi = menit - totalStop;
  // ST / ST+Margin is reported to 3 decimals, and productivity is derived from
  // that same 3-decimal figure so the screen stays internally consistent.
  const stMargin =
    input.st === null || input.st === undefined ? null : round3(input.st / ST_MARGIN_DIVISOR);

  const qty = num(input.qty);
  const effProductionRatio = qty > 0 ? 100 : 0;

  const produktivitas =
    stMargin !== null && jamProduksi > 0 ? ((qty * stMargin) / jamProduksi) * 100 : 0;

  const eff = (produktivitas * effProductionRatio) / 100;

  return {
    menit,
    jamKerja: round2(jamKerja),
    totalStop,
    jamProduksi: round2(jamProduksi),
    stMargin,
    effProductionRatio,
    produktivitas: round3(produktivitas),
    eff: round3(eff),
  };
}

export interface LhpSummary {
  total: number;
  matched: number;
  fallback: number;
  ambiguous: number;
  unmatched: number;
  totalQty: number;
  totalStop: number;
  totalJamProduksi: number;
  avgEff: number | null;
}

export interface SummarizableRow {
  matchStatus: string;
  qty: number;
  totalStop: number;
  jamProduksi: number;
  eff: number;
}

export function summarize(rows: SummarizableRow[]): LhpSummary {
  let matched = 0;
  let fallback = 0;
  let ambiguous = 0;
  let unmatched = 0;
  let totalQty = 0;
  let totalStop = 0;
  let totalJamProduksi = 0;
  let effSum = 0;

  for (const row of rows) {
    switch (row.matchStatus) {
      case "OK":
        matched += 1;
        break;
      case "FALLBACK":
        fallback += 1;
        break;
      case "AMBIGUOUS":
        ambiguous += 1;
        break;
      default:
        unmatched += 1;
        break;
    }
    totalQty += num(row.qty);
    totalStop += num(row.totalStop);
    totalJamProduksi += num(row.jamProduksi);
    effSum += num(row.eff);
  }

  return {
    total: rows.length,
    matched,
    fallback,
    ambiguous,
    unmatched,
    totalQty,
    totalStop: round2(totalStop),
    totalJamProduksi: round2(totalJamProduksi),
    avgEff: rows.length > 0 ? round3(effSum / rows.length) : null,
  };
}
