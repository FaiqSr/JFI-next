/**
 * Prisma delegate registry for the six production entry tables.
 *
 * The repositories are written once and dispatched by `ModuleConfig`. In raw SQL
 * that meant interpolating `module.table`; with Prisma Client there is no
 * `prisma[dynamicName]`, so each module maps to a concrete typed delegate here.
 *
 * Each entry also carries the *camelCase* Prisma field names for the columns that
 * vary per module (`fgColumn`, `rejectColumn`, `searchColumns`), because the Prisma
 * Client API is property-based rather than string-based.
 */
import type { PrismaClient } from "@prisma/client";
import { MODULES, type ModuleConfig, type ModuleKey } from "./constants";

/** The subset of the Prisma delegate surface the repositories rely on. */
export interface EntryDelegate {
  findMany(args?: unknown): Promise<Record<string, unknown>[]>;
  findUnique(args: unknown): Promise<Record<string, unknown> | null>;
  findFirst(args?: unknown): Promise<Record<string, unknown> | null>;
  create(args: unknown): Promise<Record<string, unknown>>;
  update(args: unknown): Promise<Record<string, unknown>>;
  updateMany(args: unknown): Promise<{ count: number }>;
  delete(args: unknown): Promise<Record<string, unknown>>;
  deleteMany(args?: unknown): Promise<{ count: number }>;
  count(args?: unknown): Promise<number>;
  aggregate(args: unknown): Promise<Record<string, unknown>>;
  groupBy?(args: unknown): Promise<Record<string, unknown>[]>;
}

/** Prisma model name for each module (used to index the PrismaClient). */
const DELEGATE_NAME: Record<ModuleKey, keyof PrismaClient> = {
  ring1: "tblRingSatu",
  ring2: "tblRingDua",
  ring3: "tblRingTiga",
  djg: "tblDjg",
  se: "tblSe",
  gnm: "tblGnm",
};

/** camelCase Prisma field per module for the FG and reject columns. */
const FG_FIELD: Record<ModuleKey, string> = {
  ring1: "finishGoodFg",
  ring2: "finishGoodFg",
  ring3: "finishGoodFg",
  djg: "fg",
  se: "finishGoodFg",
  gnm: "finishGoodFg",
};

const REJECT_FIELD: Record<ModuleKey, string | null> = {
  ring1: "reject",
  ring2: "reject",
  ring3: "reject",
  djg: "reject",
  se: "reject",
  gnm: "reject",
};

/**
 * snake_case search column -> camelCase Prisma field.
 *
 * Handles digit suffixes too (`type_1` -> `type1`): the character after the
 * underscore may be a digit, which the `[a-z]` class alone would skip and send
 * through as an invalid snake_case Prisma key.
 */
export function toField(column: string): string {
  return column.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

/** Prisma field names that are `@db.Time` columns (need a `Date` on write). */
const TIME_FIELDS = new Set(["timeStart", "timeEnd"]);

/**
 * Converts an `HH:MM` (or `HH:MM:SS`) string to the `Date` Prisma expects for a
 * `@db.Time` column. The driver anchors `TIME` onto 1970-01-01 UTC, so the
 * wall-clock time round-trips exactly (see `timeToHHMM`).
 */
function timeStringToDate(value: string): Date | null {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!match) return null;
  const [, hh, mm, ss] = match;
  return new Date(`1970-01-01T${hh.padStart(2, "0")}:${mm}:${ss ?? "00"}.000Z`);
}

/**
 * Converts a snake_case `data` object to the camelCase property names Prisma
 * expects for writes, applying the value coercions Prisma's typed input requires
 * (`@db.Time` columns must be `Date`, not `"HH:MM"`).
 *
 * Keys that are already camelCase pass through unchanged.
 */
export function toPrismaData(values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    const field = key.includes("_") ? toField(key) : key;
    if (TIME_FIELDS.has(field) && typeof value === "string") {
      const parsed = timeStringToDate(value);
      // A malformed time is dropped rather than sent as a string (which Prisma
      // rejects); validation upstream is expected to have caught it already.
      out[field] = parsed ?? value;
    } else {
      out[field] = value;
    }
  }
  return out;
}

export interface ModuleDelegateInfo {
  config: ModuleConfig;
  delegate: EntryDelegate;
  /** Prisma field name of the finish-good column (`fg` for DJG). */
  fgField: string;
  /** Prisma field name of the reject column, or null when the module has none. */
  rejectField: string | null;
  /** Prisma field names covered by the free-text `search` param. */
  searchFields: string[];
}

/**
 * Resolves the delegate + field metadata for a module.
 * `prisma` is passed in (not imported) so this module stays free of a circular
 * import on `lib/prisma.ts`.
 */
export function moduleDelegate(
  prisma: PrismaClient,
  config: ModuleConfig,
): ModuleDelegateInfo {
  const key = config.key;
  const delegate = prisma[DELEGATE_NAME[key]] as unknown as EntryDelegate;
  return {
    config,
    delegate,
    fgField: FG_FIELD[key],
    rejectField: REJECT_FIELD[key],
    searchFields: config.searchColumns.map(toField),
  };
}

/** Convenience: every module's delegate info, in canonical order. */
export function allModuleDelegates(prisma: PrismaClient): ModuleDelegateInfo[] {
  return Object.values(MODULES).map((cfg) => moduleDelegate(prisma, cfg));
}
