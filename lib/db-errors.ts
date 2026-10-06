/**
 * Database error classification, shared by the API error mapper.
 *
 * The app moved from mysql2 to Prisma. Prisma raises `PrismaClientKnownRequestError`
 * with a `code` such as `P2002` (unique violation) or `P2003` (FK violation); the
 * underlying MySQL driver error is still reachable via `meta`/`cause`. Both shapes
 * are handled here so the HTTP mapping stays intact.
 */

/** MySQL error codes we map to HTTP statuses. */
export const MYSQL_ERR = {
  DUP_ENTRY: "ER_DUP_ENTRY",
  NO_REFERENCED_ROW: "ER_NO_REFERENCED_ROW_2",
  ROW_IS_REFERENCED: "ER_ROW_IS_REFERENCED_2",
  NO_REFERENCED_ROW_1: "ER_NO_REFERENCED_ROW",
  ROW_IS_REFERENCED_1: "ER_ROW_IS_REFERENCED",
  DATA_TOO_LONG: "ER_DATA_TOO_LONG",
} as const;

/** Prisma known-request error codes we care about. */
export const PRISMA_ERR = {
  UNIQUE_CONSTRAINT: "P2002",
  FOREIGN_KEY: "P2003",
} as const;

export interface MysqlError extends Error {
  code?: string;
  errno?: number;
  sqlState?: string;
}

interface PrismaKnownError {
  code?: string;
  meta?: { target?: unknown; field_name?: unknown };
}

function asPrisma(err: unknown): PrismaKnownError | null {
  const e = err as PrismaKnownError & { name?: string };
  if (!e || typeof e !== "object") return null;
  if (typeof e.code === "string" && /^P\d{4}$/.test(e.code)) return e;
  return null;
}

export function isDuplicateError(err: unknown): boolean {
  const p = asPrisma(err);
  if (p?.code === PRISMA_ERR.UNIQUE_CONSTRAINT) return true;
  const e = err as MysqlError;
  return e?.code === MYSQL_ERR.DUP_ENTRY || e?.errno === 1062;
}

export function isForeignKeyError(err: unknown): boolean {
  const p = asPrisma(err);
  if (p?.code === PRISMA_ERR.FOREIGN_KEY) return true;
  const e = err as MysqlError;
  if (!e?.code) return false;
  return (
    e.code === MYSQL_ERR.NO_REFERENCED_ROW ||
    e.code === MYSQL_ERR.ROW_IS_REFERENCED ||
    e.code === MYSQL_ERR.NO_REFERENCED_ROW_1 ||
    e.code === MYSQL_ERR.ROW_IS_REFERENCED_1
  );
}
