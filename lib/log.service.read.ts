import { prisma } from "./prisma";
import { toWireTimestamp } from "./timezone";

/** Log reader service (keyset pagination) — mirrors csServices `log.service` reads. */

export interface LogCursor {
  beforeId: number | null;
  afterId: number | null;
  nextBeforeId: number | null;
}

export interface LogPage {
  data: Record<string, unknown>[];
  count: number;
  cursor: LogCursor;
}

export type LogTable = "api" | "error" | "audit";

export interface LogQuery {
  limit: number;
  beforeId?: number;
  afterId?: number;
}

export function parseLogQuery(searchParams: URLSearchParams): LogQuery {
  const rawLimit = Number.parseInt(searchParams.get("limit") ?? "50", 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(500, Math.max(1, rawLimit)) : 50;

  const rawBefore = Number.parseInt(searchParams.get("beforeId") ?? "", 10);
  const rawAfter = Number.parseInt(searchParams.get("afterId") ?? "", 10);

  return {
    limit,
    beforeId: Number.isFinite(rawBefore) && rawBefore >= 1 ? rawBefore : undefined,
    afterId: Number.isFinite(rawAfter) && rawAfter >= 1 ? rawAfter : undefined,
  };
}

export async function readLogs(table: LogTable, params: LogQuery): Promise<LogPage> {
  const where: Record<string, unknown> = {};
  // Keyset pagination: `beforeId` walks backwards, `afterId` forwards.
  if (params.beforeId !== undefined) where.id = { lt: params.beforeId };
  else if (params.afterId !== undefined) where.id = { gt: params.afterId };

  const args = { where, orderBy: { id: "desc" as const }, take: params.limit };
  // The three delegates have incompatible generic signatures, so they are called
  // through a widened function type rather than a union.
  const delegate = logDelegate(table) as unknown as {
    findMany(a: unknown): Promise<Record<string, unknown>[]>;
  };
  const rows = await delegate.findMany(args);

  return {
    data: rows.map((row) => toWire(table, row)),
    count: rows.length,
    cursor: {
      beforeId: params.beforeId ?? null,
      afterId: params.afterId ?? null,
      nextBeforeId: rows.length > 0 ? Number(rows[rows.length - 1].id) : null,
    },
  };
}

/** The concrete delegate for a log table (Prisma has no dynamic table access). */
function logDelegate(table: LogTable) {
  switch (table) {
    case "api":
      return prisma.tblApiLog;
    case "error":
      return prisma.tblErrorLog;
    case "audit":
      return prisma.tblAuditLog;
  }
}

function toWire(table: LogTable, row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    out[camel(key)] = value instanceof Date ? toWireTimestamp(value) : value;
  }
  if (table === "api") {
    // Body columns default to null (never populated unless API_LOG_BODIES=true).
    out.requestBody = parseJsonMaybe(row.request_body);
    out.responseBody = parseJsonMaybe(row.response_body);
  } else if (table === "error") {
    out.requestBody = parseJsonMaybe(row.request_body);
  } else {
    out.oldData = parseJsonMaybe(row.old_data);
    out.newData = parseJsonMaybe(row.new_data);
  }
  return out;
}

function camel(value: string): string {
  return value.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
}

function parseJsonMaybe(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}
