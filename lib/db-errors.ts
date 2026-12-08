export const PG_ERR = {
  UNIQUE_VIOLATION: "23505",
  FOREIGN_KEY_VIOLATION: "23503",
  NOT_NULL_VIOLATION: "23502",
  STRING_DATA_RIGHT_TRUNCATION: "22001",
} as const;

export const PRISMA_ERR = {
  UNIQUE_CONSTRAINT: "P2002",
  FOREIGN_KEY: "P2003",
} as const;

export interface PgError extends Error {
  code?: string;
  errno?: number;
  detail?: string;
  constraint?: string;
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

function pgCode(err: unknown): string | undefined {
  let current: unknown = err;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    const e = current as PgError;

    if (typeof e.code === "string" && /^[0-9A-Z]{5}$/.test(e.code)) return e.code;
    current = (e as { cause?: unknown }).cause;
  }
  return undefined;
}

export function isDuplicateError(err: unknown): boolean {
  const p = asPrisma(err);
  if (p?.code === PRISMA_ERR.UNIQUE_CONSTRAINT) return true;
  return pgCode(err) === PG_ERR.UNIQUE_VIOLATION;
}

export function isForeignKeyError(err: unknown): boolean {
  const p = asPrisma(err);
  if (p?.code === PRISMA_ERR.FOREIGN_KEY) return true;
  return pgCode(err) === PG_ERR.FOREIGN_KEY_VIOLATION;
}
