import { LHP_BATCH_SIZE } from "../constants";
import type { LhpArea, ModuleConfig } from "../constants";
import { prisma } from "../prisma";
import { moduleDelegate, type ModuleDelegateInfo } from "../prisma-delegates";

/** LHP data repository: reads production rows for LHP areas. */

export interface SourceRow extends Record<string, unknown> {
  id: number;
  area: string;
}

export interface LhpQuery {
  area: LhpArea;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  limit?: number;
  offset?: number;
  /** When true, returns the full filtered set (search path) up to the scan cap. */
  scanAll?: boolean;
  cap?: number;
}

/** Converts a `YYYY-MM-DD` bound to an inclusive [gte, lt) range on `createdAt`. */
function createdAtRange(
  dateFrom?: string,
  dateTo?: string,
): Record<string, Date> | undefined {
  if (!dateFrom && !dateTo) return undefined;
  const range: Record<string, Date> = {};
  if (dateFrom) range.gte = new Date(`${dateFrom}T00:00:00.000Z`);
  if (dateTo) {
    const next = new Date(`${dateTo}T00:00:00.000Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    range.lt = next;
  }
  return range;
}

/**
 * Builds the Prisma `where` for one area's table.
 *
 * `searchFields` comes from the module config, so a field that only exists on
 * some tables (e.g. `productName` on the rings but not on `tbl_se`/`tbl_gnm`)
 * is never referenced where it would raise a Prisma validation error.
 * The operator name is searched through the relation.
 */
function buildWhere(
  info: ModuleDelegateInfo,
  dateFrom?: string,
  dateTo?: string,
  search?: string,
): Record<string, unknown> {
  const where: Record<string, unknown> = {};

  const range = createdAtRange(dateFrom, dateTo);
  if (range) where.createdAt = range;

  if (search) {
    where.OR = [
      ...info.searchFields.map((field) => ({ [field]: { contains: search } })),
      { operator: { fullName: { contains: search } } },
    ];
  }

  return where;
}

/**
 * Converts a Prisma row (camelCase model fields) to the snake_case shape the
 * legacy LHP consumers expect (`source.job_description`, `source.time_start`,
 * ...). Keeping this at the repository boundary means the LHP fidelity logic in
 * `lhp.service.ts` / `efficiency.service.ts` needs no changes.
 */
function toSnakeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const snake = key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
    out[snake] = value;
  }
  return out;
}

/** Flattens the included `operator` relation into `operator_full_name`. */
function withOperatorName(row: Record<string, unknown>): Record<string, unknown> {
  const source = row as Record<string, unknown> & { operator?: { fullName?: string } | null };
  const rest: Record<string, unknown> = { ...source };
  delete rest.operator;
  const flat = toSnakeRow(rest);
  flat.operator_full_name = source.operator?.fullName ?? null;
  return flat;
}

export async function countRows(module: ModuleConfig, query_: LhpQuery): Promise<number> {
  const info = moduleDelegate(prisma, module);
  return info.delegate.count({
    where: buildWhere(info, query_.dateFrom, query_.dateTo, query_.search),
  });
}

/** Windowed page of source rows ordered oldest-first. */
export async function pageRows(
  module: ModuleConfig,
  query_: LhpQuery,
): Promise<Record<string, unknown>[]> {
  const info = moduleDelegate(prisma, module);
  const rows = await info.delegate.findMany({
    where: buildWhere(info, query_.dateFrom, query_.dateTo, query_.search),
    include: { operator: { select: { fullName: true } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: query_.limit ?? 15,
    skip: query_.offset ?? 0,
  });
  return rows.map((r) => withOperatorName(r as Record<string, unknown>));
}

/** Full filtered set (search path) capped by the scan limit. */
export async function scanRows(
  module: ModuleConfig,
  query_: LhpQuery,
): Promise<{ rows: Record<string, unknown>[]; truncated: boolean }> {
  const cap = query_.cap ?? 20_000;
  const info = moduleDelegate(prisma, module);
  const rows = await info.delegate.findMany({
    where: buildWhere(info, query_.dateFrom, query_.dateTo, query_.search),
    include: { operator: { select: { fullName: true } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: cap + 1,
  });
  const truncated = rows.length > cap;
  const sliced = truncated ? rows.slice(0, cap) : rows;
  return { rows: sliced.map((r) => withOperatorName(r as Record<string, unknown>)), truncated };
}

/** Bulk fetch by id batches (used by the efficiency snapshot). */
export async function batchedRows(
  module: ModuleConfig,
  query_: LhpQuery,
): Promise<Record<string, unknown>[]> {
  const info = moduleDelegate(prisma, module);
  const out: Record<string, unknown>[] = [];
  const base = buildWhere(info, query_.dateFrom, query_.dateTo, undefined);
  let lastId = 0;
  for (;;) {
    const rows = await info.delegate.findMany({
      where: { ...base, id: { gt: lastId } },
      include: { operator: { select: { fullName: true } } },
      orderBy: { id: "asc" },
      take: LHP_BATCH_SIZE,
    });
    if (rows.length === 0) break;
    out.push(...rows.map((r) => withOperatorName(r as Record<string, unknown>)));
    lastId = Number((rows[rows.length - 1] as { id: number }).id);
    if (rows.length < LHP_BATCH_SIZE) break;
  }
  return out;
}

/** Module that owns a given LHP area. */
export function moduleForArea(area: LhpArea, modules: Record<string, ModuleConfig>): ModuleConfig {
  switch (area) {
    case "RING_1":
      return modules.ring1;
    case "RING_2":
      return modules.ring2;
    case "RING_3":
      return modules.ring3;
    case "SE":
      return modules.se;
  }
}

export async function findByKey(module: ModuleConfig, id: number): Promise<Record<string, unknown> | null> {
  const info = moduleDelegate(prisma, module);
  const row = await info.delegate.findUnique({ where: { id } });
  return row ? toSnakeRow(row as Record<string, unknown>) : null;
}
