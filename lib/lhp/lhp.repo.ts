import { LHP_BATCH_SIZE } from "../constants";
import type { LhpArea, ModuleConfig } from "../constants";
import { prisma } from "../prisma";
import { jakartaDayRange } from "../timezone";
import { moduleDelegate, type ModuleDelegateInfo } from "../prisma-delegates";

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

  scanAll?: boolean;
  cap?: number;
}

function createdAtRange(
  dateFrom?: string,
  dateTo?: string,
): Record<string, Date> | undefined {
  return jakartaDayRange(dateFrom, dateTo);
}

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
      ...info.searchFields.map((field) => ({ [field]: { contains: search, mode: "insensitive" as const } })),
      { operator: { fullName: { contains: search, mode: "insensitive" as const } } },
    ];
  }

  return where;
}

function toSnakeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const snake = key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
    out[snake] = value;
  }
  return out;
}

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
