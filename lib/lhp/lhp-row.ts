import type { LhpArea } from "../constants";
import { timeToHHMM } from "../utils";
import { toWireTimestamp } from "../timezone";
import { buildKodeIndex, resolveKode, prosesFromProductName, type KodeIndex } from "./kode";
import { computeLhpMetrics } from "./calc";
import { resolveShift } from "./shift";
import { resolveJoinedName } from "../operator-name";
import * as masterRepo from "./lhp-master.repo";
/** Builds a KODE index from a module's master rows (camelCase Prisma shape). */
export async function kodeIndexForArea(area: LhpArea): Promise<KodeIndex> {
  const [master, alias] = await Promise.all([
    masterRepo.kodeByArea(area),
    masterRepo.aliasByArea(area),
  ]);
  return buildKodeIndex(master, alias);
}
/**
 * Pure LHP row derivation + KODE-index memoisation.
 *
 * These are utilities (no orchestration): the route handlers drive the query
 * flow and call these helpers to turn a raw source row into the wire `LhpRow`.
 */

/** OR/IR/SOLID fallback derived from the product name. */
export function fallbackOrIr(productName: string | null): string | null {
  const proses = prosesFromProductName(productName);
  if (proses) return proses;
  const text = String(productName ?? "").toUpperCase();
  return /(?:^|[^A-Z])SOLID(?:[^A-Z]|$)/.test(text) ? "SOLID" : null;
}

export interface LhpRow {
  id: number;
  area: LhpArea;
  tanggal: string | null;
  shift: number | null;
  shiftSource: string | null;
  start: string | null;
  stop: string | null;
  soNo: string | null;
  operatorId: number | null;
  namaOperator: string | null;
  jobDescription: string | null;
  productName: string | null;
  materialType: string | null;
  size: string | null;
  class: string | null;
  thickness: string | null;
  kode: string | null;
  namaMesin: string | null;
  proses: string | null;
  prosesProduksi: string;
  orIr: string | null;
  className: string | null;
  matchStatus: string;
  matchReason: string | null;
  candidates: number;
  st: number | null;
  stMargin: number | null;
  qty: number;
  reject: number | null;
  a: number | null;
  b: number | null;
  c: number | null;
  d: number | null;
  e: number | null;
  f: number | null;
  totalStop: number;
  menit: number;
  jamKerja: number;
  jamProduksi: number;
  effProductionRatio: number;
  produktivitas: number;
  eff: number;
  materialNoted: string | null;
  notedJobdesc: string | null;
  notedSizeOdId: string | null;
  timeNote: string | null;
  noted: { jobdesc: string | null; material: string | null; sizeOdId: string | null };
  createdAt: string | null;
}

/** Turns one raw source row into the wire `LhpRow`. */
export function buildLhpRow(
  area: LhpArea,
  source: Record<string, unknown>,
  index: KodeIndex,
): LhpRow {
  const resolved = resolveKode(
    {
      jobDescription: source.job_description as string,
      size: (source.size as string) ?? null,
      productName: (source.product_name as string) ?? null,
    },
    index,
  );

  const qty = Number(source.finish_good_fg ?? 0) || 0;
  const shift = resolveShift(source.shift as number | null, timeToHHMM(source.time_start as string));
  const metrics = computeLhpMetrics({
    timeStart: timeToHHMM(source.time_start as string),
    timeEnd: timeToHHMM(source.time_end as string),
    st: resolved.st,
    qty,
    gantiOrderA: source.ganti_order_a as number | null,
    repairB: source.repair_b as number | null,
    materialTungguC: source.material_tunggu_c as number | null,
    operatorD: source.operator_d as number | null,
    maintenanceE: source.maintenance_e as number | null,
    checkingF: source.checking_f as number | null,
  });

  const operatorId =
    source.operator_id === null || source.operator_id === undefined
      ? null
      : Number(source.operator_id);
  const createdAt = source.created_at instanceof Date
    ? toWireTimestamp(source.created_at)
    : (source.created_at as string | null);

  return {
    id: Number(source.id),
    area,
    tanggal: createdAt ? createdAt.slice(0, 10) : null,
    shift: shift.shift,
    shiftSource: shift.shiftSource,
    start: timeToHHMM(source.time_start as string),
    stop: timeToHHMM(source.time_end as string),
    soNo: (source.so_no as string) ?? null,
    operatorId,
    // Name comes solely from the `users` relation.
    namaOperator: resolveJoinedName(source.operator_full_name),
    jobDescription: (source.job_description as string) ?? null,
    productName: (source.product_name as string | undefined) ?? null,
    materialType: (source.material_type as string | undefined) ?? null,
    size: (source.size as string | undefined) ?? null,
    class: (source.class as string | undefined) ?? null,
    thickness: (source.thickness as string | undefined) ?? null,
    kode: resolved.kode,
    namaMesin: resolved.matchStatus === "UNMATCHED" ? null : resolved.namaMesin,
    proses: resolved.proses,
    prosesProduksi: (source.job_description as string) ?? "",
    orIr: resolved.proses ?? fallbackOrIr((source.product_name as string | undefined) ?? null),
    className: resolved.className,
    matchStatus: resolved.matchStatus,
    matchReason: resolved.reason,
    candidates: resolved.candidates,
    st: resolved.st,
    stMargin: metrics.stMargin,
    qty,
    reject: (source.reject as number | null) ?? null,
    a: (source.ganti_order_a as number | null) ?? null,
    b: (source.repair_b as number | null) ?? null,
    c: (source.material_tunggu_c as number | null) ?? null,
    d: (source.operator_d as number | null) ?? null,
    e: (source.maintenance_e as number | null) ?? null,
    f: (source.checking_f as number | null) ?? null,
    totalStop: metrics.totalStop,
    menit: metrics.menit,
    jamKerja: metrics.jamKerja,
    jamProduksi: metrics.jamProduksi,
    effProductionRatio: metrics.effProductionRatio,
    produktivitas: metrics.produktivitas,
    eff: metrics.eff,
    materialNoted:
      ((source.material_noted as string | undefined) ??
        (source.noted_material as string | undefined)) ??
      null,
    notedJobdesc: (source.noted_jobdesc as string | undefined) ?? null,
    notedSizeOdId: (source.noted_size_od_id as string | undefined) ?? null,
    timeNote: (source.time_note as string | undefined) ?? null,
    noted: {
      jobdesc: (source.noted_jobdesc as string | undefined) ?? null,
      material:
        ((source.material_noted as string | undefined) ??
          (source.noted_material as string | undefined)) ??
        null,
      sizeOdId: (source.noted_size_od_id as string | undefined) ?? null,
    },
    createdAt,
  };
}

interface IndexCacheEntry {
  index: KodeIndex;
  expiresAt: number;
}

const indexCache = new Map<string, IndexCacheEntry>();
const INDEX_TTL_MS = 60_000;

/** Memoised KODE index for an area (60s TTL), built from the master tables. */
export async function kodeIndex(area: LhpArea): Promise<KodeIndex> {
  const now = Date.now();
  const cached = indexCache.get(area);
  if (cached && cached.expiresAt > now) return cached.index;

  const [master, alias] = await Promise.all([
    masterRepo.kodeByArea(area),
    masterRepo.aliasByArea(area),
  ]);
  const index = buildKodeIndex(master, alias);
  indexCache.set(area, { index, expiresAt: now + INDEX_TTL_MS });
  return index;
}

/** Invalidates the memoised KODE index (called after master writes). */
export function invalidateKodeIndex(area?: string): void {
  if (area) indexCache.delete(area);
  else indexCache.clear();
}
