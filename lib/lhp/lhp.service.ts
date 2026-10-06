import { AppError, buildPagination, type Pagination } from "../http";
import { getEnv } from "../env";
import {
  LHP_AREAS,
  LHP_EXPORT_CAP,
  LHP_SUMMARY_CAP,
  MODULES,
  type LhpArea,
} from "../constants";
import { isValidDate, timeToHHMM } from "../utils";
import { toWireTimestamp } from "../timezone";
import * as repo from "./lhp.repo";
import * as masterRepo from "./lhp-master.repo";
import { buildKodeIndex, resolveKode, prosesFromProductName, type KodeIndex } from "./kode";
import { computeLhpMetrics, summarize, type LhpSummary } from "./calc";
import { resolveShift } from "./shift";
import { resolveJoinedName } from "../operator-name";

/** LHP report builder — mirrors csServices `lhp.service`. */

/** OR/IR/SOLID fallback derived from the product name. */
function fallbackOrIr(productName: string | null): string | null {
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

export interface LhpFilters {
  area: LhpArea;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

interface IndexCacheEntry {
  index: KodeIndex;
  expiresAt: number;
}

const indexCache = new Map<string, IndexCacheEntry>();
const INDEX_TTL_MS = 60_000;

async function kodeIndex(area: LhpArea): Promise<KodeIndex> {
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

function validateFilters(filters: LhpFilters): void {
  if (!LHP_AREAS.includes(filters.area)) {
    throw new AppError(`area must be one of ${LHP_AREAS.join(", ")}`, 400);
  }
  if (filters.dateFrom && !isValidDate(filters.dateFrom)) {
    throw new AppError("dateFrom must not exceed dateTo", 400);
  }
  if (filters.dateTo && !isValidDate(filters.dateTo)) {
    throw new AppError("dateFrom must not exceed dateTo", 400);
  }
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    throw new AppError("dateFrom must not exceed dateTo", 400);
  }
}

function buildRow(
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

export interface LhpResult {
  data: LhpRow[];
  summary: LhpSummary;
  summaryCapped: boolean;
  truncated: boolean;
  pagination: Pagination;
}

export async function buildLhp(
  filters: LhpFilters,
  pagination: { page: number; pageSize: number },
): Promise<LhpResult> {
  validateFilters(filters);
  const mod = repo.moduleForArea(filters.area, MODULES);
  const index = await kodeIndex(filters.area);

  const total = await repo.countRows(mod, {
    area: filters.area,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    search: filters.search,
  });

  // Search path loads the whole filtered set (capped) so search matches computed fields.
  if (filters.search) {
    const { rows, truncated } = await repo.scanRows(mod, {
      area: filters.area,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      search: filters.search,
      cap: getEnv().LHP_SCAN_CAP,
    });
    const built = rows.map((r) => buildRow(filters.area, r, index));
    const summary = summarize(built);
    const start = (pagination.page - 1) * pagination.pageSize;
    return {
      data: built.slice(start, start + pagination.pageSize),
      summary,
      summaryCapped: false,
      truncated,
      pagination: buildPagination(pagination.page, pagination.pageSize, built.length),
    };
  }

  // Summary is computed over the capped filtered set; pagination.total stays exact.
  const summaryRows = await repo.scanRows(mod, {
    area: filters.area,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    cap: LHP_SUMMARY_CAP,
  });
  const summaryBuilt = summaryRows.rows.map((r) => buildRow(filters.area, r, index));
  const summary = summarize(summaryBuilt);

  const pageRows = await repo.pageRows(mod, {
    area: filters.area,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    limit: pagination.pageSize,
    offset: (pagination.page - 1) * pagination.pageSize,
  });
  const data = pageRows.map((r) => buildRow(filters.area, r, index));

  return {
    data,
    summary,
    summaryCapped: summaryRows.truncated,
    truncated: false,
    pagination: buildPagination(pagination.page, pagination.pageSize, total),
  };
}

export interface LhpExportResult {
  data: LhpRow[];
  summary: LhpSummary;
  truncated: boolean;
}

export async function buildLhpExport(filters: LhpFilters): Promise<LhpExportResult> {
  validateFilters(filters);
  const mod = repo.moduleForArea(filters.area, MODULES);
  const index = await kodeIndex(filters.area);

  const { rows, truncated } = await repo.scanRows(mod, {
    area: filters.area,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    search: filters.search,
    cap: LHP_EXPORT_CAP,
  });

  const built = rows.map((r) => buildRow(filters.area, r, index));
  return { data: built, summary: summarize(built), truncated };
}
