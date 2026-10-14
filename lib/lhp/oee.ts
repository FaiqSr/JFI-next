import { LHP_SUMMARY_CAP, OEE_LOADING_MINUTES, OEE_TARGET } from "../constants";
import type { FlatRow } from "./efficiency";

/**
 * OEE (Overall Equipment Effectiveness) derivation — pure utility.
 *
 * Every figure is derived from the same `FlatRow` set the efficiency report
 * uses, so the OEE screen and the efficiency screen can never disagree about
 * the underlying A–F minutes, production minutes, or quantity.
 *
 * Units are MINUTES throughout (matching the legacy factory template):
 * - Operating Time  = production minutes (start–stop minus A–F)
 * - Loading Time    = 455 mnt per shift − preventive minutes (kolom E)
 * - Standard Cycle Time = `st`, the master capacity in minutes per unit
 *
 * All divisions are guarded: a zero denominator yields 0 (never NaN/Infinity).
 */

const SHIFT_MINUTES = 455;

export interface OeeTotals {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  /** Total Breakdown/Setup — A+B+C+D+E+F, in minutes. */
  totalStop: number;
  /** Waktu kerja yang tercatat (start–stop), in minutes. */
  workMinutes: number;
  /** Waktu tersedia = 455 × (jumlah shift unik per hari) − preventive. */
  loadingTime: number;
  /** Jam produksi (operating time), in minutes. */
  operatingTime: number;
  /** Rata-rata standard cycle time (menit/unit), null bila seluruh baris tanpa ST. */
  standardCycleTime: number | null;
  /** Hasil produksi. */
  qtyProceed: number;
  /** G — reject. */
  reject: number;
  /** H — rework (hanya tersedia pada modul DJG; 0 untuk area LHP). */
  rework: number;
  /** Total scrap/rework/startup loss = G + H. */
  totalScrap: number;
  productivity: number;
  availability: number;
  performance: number;
  quality: number;
  oee: number;
  alert: boolean;
}

export interface OeeRow extends OeeTotals {
  machineKey: string;
  machine: string;
  shiftCount: number;
  sourceCount: number;
}

export interface OeeGroup {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  totalStop: number;
  workMinutes: number;
  operatingTime: number;
  qtyProceed: number;
  reject: number;
  rework: number;
  stWeighted: number;
  stQty: number;
  shiftKeys: Set<string>;
}

function num(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** Rata-rata proporsional: Σ(st × qty) / Σ(qty). */
function weightedCycle(stWeighted: number, stQty: number): number | null {
  if (stQty <= 0) return null;
  const value = stWeighted / stQty;
  return Number.isFinite(value) ? value : null;
}

function ratio(numerator: number, denominator: number): number {
  if (!(denominator > 0)) return 0;
  const value = (numerator / denominator) * 100;
  return Number.isFinite(value) ? value : 0;
}

/** Accumulates one flat row into a group (in place). */
export function addToGroup(group: OeeGroup, row: FlatRow): void {
  group.a += num(row.a);
  group.b += num(row.b);
  group.c += num(row.c);
  group.d += num(row.d);
  group.e += num(row.e);
  group.f += num(row.f);
  group.totalStop += num(row.totalStop);
  group.workMinutes += num(row.workMinutes);
  group.operatingTime += num(row.productionMinutes);
  group.qtyProceed += num(row.quantity);
  group.reject += num(row.reject);
  group.rework += num(row.rework);
  const cycle = row.stMargin;
  if (cycle !== null && cycle > 0 && row.quantity > 0) {
    group.stWeighted += cycle * row.quantity;
    group.stQty += row.quantity;
  }
  // A shift key needs both a date and a shift; "tanpa data" rows contribute
  // loading time through the shift count only, so loading time scales with the
  // number of recorded shift-days in the period.
  const date = row.date ?? "";
  const shift = row.shift;
  if (date && shift !== null && shift !== undefined) group.shiftKeys.add(`${date}#${shift}`);
}

/** Empty group accumulator. */
export function emptyGroup(): OeeGroup {
  return {
    a: 0, b: 0, c: 0, d: 0, e: 0, f: 0,
    totalStop: 0, workMinutes: 0, operatingTime: 0,
    qtyProceed: 0, reject: 0, rework: 0,
    stWeighted: 0, stQty: 0, shiftKeys: new Set<string>(),
  };
}

/**
 * Finalises one group into an OEE aggregate.
 *
 * `loadingTime` uses the recorded shift count times the per-shift loading
 * minutes, less the preventive minutes (kolom E). When no shift was recorded
 * the row falls back to a single shift, so a period with data never reports a
 * zero loading time and therefore never a meaningless 0% availability.
 */
export function finalizeRow(base: {
  machineKey: string;
  machine: string;
  sourceCount: number;
}, group: OeeGroup): OeeRow {
  const shiftCount = Math.max(group.shiftKeys.size, base.sourceCount > 0 ? 1 : 0);
  const loadingTime = Math.max(SHIFT_MINUTES * shiftCount - group.e, 0);
  const operatingTime = group.operatingTime;
  const standardCycleTime = weightedCycle(group.stWeighted, group.stQty);
  const totalScrap = group.reject + group.rework;
  const qtyProceed = group.qtyProceed;

  const availability = ratio(loadingTime - group.totalStop, loadingTime);
  const performance =
    standardCycleTime === null ? ratio(qtyProceed, loadingTime) : ratio(standardCycleTime * qtyProceed, operatingTime);
  const quality = ratio(qtyProceed - totalScrap, qtyProceed);
  const productivity = ratio(standardCycleTime === null ? 0 : standardCycleTime * qtyProceed, operatingTime);

  const oee = (availability * performance * quality) / 10_000;

  return {
    machineKey: base.machineKey,
    machine: base.machine,
    sourceCount: base.sourceCount,
    shiftCount,
    a: group.a,
    b: group.b,
    c: group.c,
    d: group.d,
    e: group.e,
    f: group.f,
    totalStop: group.totalStop,
    workMinutes: group.workMinutes,
    loadingTime,
    operatingTime,
    standardCycleTime,
    qtyProceed,
    reject: group.reject,
    rework: group.rework,
    totalScrap,
    productivity,
    availability,
    performance,
    quality,
    oee,
    alert: OEE_TARGET > 0 && oee < OEE_TARGET,
  };
}

/** Groups flat rows by machine and finalises one OEE row per machine. */
export function aggregateOee(rows: FlatRow[]): OeeRow[] {
  const groups = new Map<string, { machine: string; group: OeeGroup; count: number }>();
  for (const row of rows) {
    const key = row.machineKey || "machine:unknown";
    const entry = groups.get(key);
    if (entry) {
      addToGroup(entry.group, row);
      entry.count += 1;
    } else {
      const group = emptyGroup();
      addToGroup(group, row);
      groups.set(key, { machine: row.machineName ?? "Tanpa Mesin", group, count: 1 });
    }
  }

  const out: OeeRow[] = [];
  for (const [machineKey, entry] of groups) {
    out.push(finalizeRow({ machineKey, machine: entry.machine, sourceCount: entry.count }, entry.group));
  }
  out.sort((a, b) => a.machine.localeCompare(b.machine, "id-ID") || a.machineKey.localeCompare(b.machineKey));
  return out;
}

/** Aggregate `summary` over the same rows (shift counts summed across machines). */
export function summarizeOee(rows: FlatRow[]): OeeTotals {
  const group = emptyGroup();
  for (const row of rows) addToGroup(group, row);
  const total = finalizeRow({ machineKey: "machine:all", machine: "Total", sourceCount: rows.length }, group);
  const {
    machineKey: _machineKey,
    machine: _machine,
    sourceCount: _sourceCount,
    shiftCount: _shiftCount,
    ...totals
  } = total;
  void _machineKey;
  void _machine;
  void _sourceCount;
  void _shiftCount;
  return totals;
}

/** Number of rows read before the scan cap truncated the source. */
export const OEE_SCAN_CAP = LHP_SUMMARY_CAP;

export { OEE_LOADING_MINUTES, OEE_TARGET };
