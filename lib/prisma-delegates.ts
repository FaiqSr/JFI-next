import type { PrismaClient } from "@prisma/client";
import { MODULES, type ModuleConfig, type ModuleKey } from "./constants";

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

const DELEGATE_NAME: Record<ModuleKey, keyof PrismaClient> = {
  ring1: "tblRingSatu",
  ring2: "tblRingDua",
  ring3: "tblRingTiga",
  djg: "tblDjg",
  se: "tblSe",
  gnm: "tblGnm",
};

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

export function toField(column: string): string {
  return column.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

const TIME_FIELDS = new Set(["timeStart", "timeEnd"]);

function timeStringToDate(value: string): Date | null {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!match) return null;
  const [, hh, mm, ss] = match;
  return new Date(`1970-01-01T${hh.padStart(2, "0")}:${mm}:${ss ?? "00"}.000Z`);
}

export function toPrismaData(values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    const field = key.includes("_") ? toField(key) : key;
    if (TIME_FIELDS.has(field) && typeof value === "string") {
      const parsed = timeStringToDate(value);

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

  fgField: string;

  rejectField: string | null;

  searchFields: string[];
}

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

export function allModuleDelegates(prisma: PrismaClient): ModuleDelegateInfo[] {
  return Object.values(MODULES).map((cfg) => moduleDelegate(prisma, cfg));
}
