import { LHP_SUMMARY_CAP, OEE_LOADING_MINUTES, OEE_TARGET } from "../constants";
import type { FlatRow } from "./efficiency";

export interface OeeTotals {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;

  totalStop: number;

  workMinutes: number;

  loadingTime: number;

  operatingTime: number;

  standardCycleTime: number | null;

  qtyProceed: number;

  reject: number;

  rework: number;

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

  const date = row.date ?? "";
  const shift = row.shift;
  if (date && shift !== null && shift !== undefined) group.shiftKeys.add(`${date}#${shift}`);
}

export function emptyGroup(): OeeGroup {
  return {
    a: 0, b: 0, c: 0, d: 0, e: 0, f: 0,
    totalStop: 0, workMinutes: 0, operatingTime: 0,
    qtyProceed: 0, reject: 0, rework: 0,
    stWeighted: 0, stQty: 0, shiftKeys: new Set<string>(),
  };
}

export function finalizeRow(base: {
  machineKey: string;
  machine: string;
  sourceCount: number;
}, group: OeeGroup): OeeRow {
  const shiftCount = Math.max(group.shiftKeys.size, base.sourceCount > 0 ? 1 : 0);
  const loadingTime = Math.max(OEE_LOADING_MINUTES * shiftCount - group.e, 0);
  const operatingTime = group.operatingTime;
  const standardCycleTime = weightedCycle(group.stWeighted, group.stQty);
  const totalScrap = group.reject + group.rework;
  const qtyProceed = group.qtyProceed;

  const availability = ratio(operatingTime, loadingTime);
  const totalCount = qtyProceed + totalScrap;
  const performance = standardCycleTime === null ? 0 : ratio(standardCycleTime * totalCount, operatingTime);
  const quality = ratio(qtyProceed, totalCount);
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

export function aggregateOee(rows: FlatRow[]): OeeRow[] {
  const groups = new Map<string, { machine: string; group: OeeGroup; count: number }>();

  for (const row of rows) {
    if (row.machineName === null || row.stMargin === null || row.stMargin <= 0) continue;
    const key = row.machineKey || "machine:unknown";
    const entry = groups.get(key);
    if (entry) {
      addToGroup(entry.group, row);
      entry.count += 1;
    } else {
      const group = emptyGroup();
      addToGroup(group, row);
      groups.set(key, { machine: row.machineName ?? "Lain-lain", group, count: 1 });
    }
  }

  const out: OeeRow[] = [];
  for (const [machineKey, entry] of groups) {
    out.push(finalizeRow({ machineKey, machine: entry.machine, sourceCount: entry.count }, entry.group));
  }
  out.sort((a, b) => a.machine.localeCompare(b.machine, "id-ID") || a.machineKey.localeCompare(b.machineKey));
  return out;
}

export function summarizeOee(rows: FlatRow[]): OeeTotals {
  const group = emptyGroup();
  const measurableRows = rows.filter(
    (row) => row.machineName !== null && row.stMargin !== null && row.stMargin > 0,
  );
  for (const row of measurableRows) addToGroup(group, row);
  const total = finalizeRow({ machineKey: "machine:all", machine: "Total", sourceCount: measurableRows.length }, group);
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

export interface OeeHistoryPoint {
  month: string;
  label: string;
  oee: number;
  availability: number;
  performance: number;
  quality: number;
  sourceCount: number;
}

const MONTH_LABELS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

export function aggregateOeeHistory(
  rows: FlatRow[],
  year: number,
  search?: string,
): OeeHistoryPoint[] {
  const keyword = search?.trim().toLowerCase() ?? "";
  const buckets = new Map<string, FlatRow[]>();

  for (const row of rows) {
    if (row.machineName === null || row.stMargin === null || row.stMargin <= 0) continue;
    if (keyword && !row.machineName.toLowerCase().includes(keyword)) continue;
    const ym = row.date?.slice(0, 7);
    if (!ym || !ym.startsWith(`${year}-`)) continue;
    const list = buckets.get(ym);
    if (list) list.push(row);
    else buckets.set(ym, [row]);
  }

  return MONTH_LABELS_ID.map((label, index) => {
    const mm = String(index + 1).padStart(2, "0");
    const month = `${year}-${mm}`;
    const monthRows = buckets.get(month) ?? [];
    if (monthRows.length === 0) {
      return {
        month,
        label,
        oee: 0,
        availability: 0,
        performance: 0,
        quality: 0,
        sourceCount: 0,
      };
    }
    const totals = summarizeOee(monthRows);
    return {
      month,
      label,
      oee: totals.oee,
      availability: totals.availability,
      performance: totals.performance,
      quality: totals.quality,
      sourceCount: monthRows.length,
    };
  });
}

export const OEE_SCAN_CAP = LHP_SUMMARY_CAP;

export { OEE_LOADING_MINUTES, OEE_TARGET };
