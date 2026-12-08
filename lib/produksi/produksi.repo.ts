import type { ModuleConfig } from "../constants";
import { timeToHHMM } from "../utils";
import { toWireTimestamp } from "../timezone";
import { jakartaDayRange } from "../timezone";
import { prisma } from "../prisma";
import { moduleDelegate, toPrismaData } from "../prisma-delegates";

/**
 * Production entry repository.
 *
 * Column names are always derived from the module config (literals), never from
 * user input. Each module maps its snake_case DB columns to the camelCase wire
 * shape the dashboards/entry clients expect.
 */

/** camelCase field -> snake_case column for the *input* payload. */
const FIELD_TO_COLUMN: Record<string, string> = {
  jobDescription: "job_description",
  notedJobdesc: "noted_jobdesc",
  soNo: "so_no",
  materialType: "material_type",
  productName: "product_name",
  size: "size",
  class: "class",
  thickness: "thickness",
  notedSizeOdId: "noted_size_od_id",
  materialNoted: "material_noted",
  notedMaterial: "noted_material",
  timeStart: "time_start",
  timeEnd: "time_end",
  timeNote: "time_note",
  gantiOrderA: "ganti_order_a",
  repairB: "repair_b",
  materialTungguC: "material_tunggu_c",
  operatorD: "operator_d",
  maintenanceE: "maintenance_e",
  checkingF: "checking_f",
  finishGoodFG: "finish_good_fg",
  reject: "reject",
  shift: "shift",
  typeProduct: "type_product",
  innerDiameter: "inner_diameter",
  outerDiameter: "outer_diameter",
  fg: "fg",
  metal: "metal",
  filler: "filler",
  rework: "rework",
  hoop: "hoop",
  innerRing: "inner_ring",
  outerRing: "outer_ring",
  type1: "type_1",
  type2: "type_2",
};

/**
 * Prisma model field -> camelCase wire key used in responses.
 *
 * Prisma returns model field names (camelCase), not physical column names, so
 * this maps those to the wire contract. Note the acronym exceptions: Prisma's
 * `finishGoodFg` must surface as `finishGoodFG`, which the legacy clients expect.
 */
const PRISMA_FIELD_TO_WIRE: Record<string, string> = {
  finishGoodFg: "finishGoodFG",
};

/**
 * Wire keys that must be rendered as `HH:MM` from a `TIME` column.
 * Prisma returns these as `Date` (epoch-anchored), mysql2 returned strings.
 */
const TIME_WIRE_KEYS = new Set(["timeStart", "timeEnd"]);

function fieldToWire(field: string): string {
  return PRISMA_FIELD_TO_WIRE[field] ?? field;
}

export interface EntryRow extends Record<string, unknown> {
  id: number;
  operator_id?: number | null;
  /** Present when the row was read through the operator relation. */
  operatorFullName?: string | null;
}

/**
 * Converts a validated payload into DB column values plus the operator id.
 * The name is NOT stored — it is read from `users.full_name` via the
 * `operator_id` relation.
 *
 * Keys stay snake_case here; `toPrismaData` converts them to model fields at the
 * write boundary.
 */
export function payloadToColumns(
  payload: Record<string, unknown>,
  identity: { operatorId: number },
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    operator_id: identity.operatorId,
  };
  for (const [field, value] of Object.entries(payload)) {
    const column = FIELD_TO_COLUMN[field];
    if (!column) continue;
    if (value === undefined) continue;
    out[column] = value;
  }
  return out;
}

/**
 * Normalises a Prisma row into the camelCase wire shape.
 *
 * Prisma returns JS-native values (`Date`, `Decimal`, `boolean`) where mysql2
 * returned strings/numbers, so the conversions happen here.
 */
export function toWire(row: Record<string, unknown>): EntryRow {
  const out: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(row)) {
    const wireKey = fieldToWire(field);
    if (TIME_WIRE_KEYS.has(field)) {
      out[wireKey] = timeToHHMM(value as Date | string | null);
    } else if (field === "createdAt") {
      out[wireKey] = value instanceof Date ? toWireTimestamp(value) : value;
    } else if (field === "operatorId") {
      out.operatorId = value === null || value === undefined ? null : Number(value);
    } else if (field === "operator_full_name") {
      // From the `users` relation — surfaced as `operatorFullName`, never as a
      // wire field of its own (the service folds it into `namaOperator`).
      out.operatorFullName = value ?? null;
    } else {
      out[wireKey] = value;
    }
  }
  return out as EntryRow;
}

/** Flattens a Prisma row's included `operator` relation into `operator_full_name`. */
function flattenOperator(row: Record<string, unknown>): Record<string, unknown> {
  const source = row as Record<string, unknown> & { operator?: { fullName?: string } | null };
  const rest: Record<string, unknown> = { ...source };
  delete rest.operator;
  rest.operator_full_name = source.operator?.fullName ?? null;
  return rest;
}

export async function insertEntry(
  module: ModuleConfig,
  values: Record<string, unknown>,
): Promise<number> {
  const { delegate } = moduleDelegate(prisma, module);
  const created = await delegate.create({ data: toPrismaData(values) });
  return Number(created.id);
}

export async function findEntryById(
  module: ModuleConfig,
  id: number,
): Promise<Record<string, unknown> | null> {
  const { delegate } = moduleDelegate(prisma, module);
  const row = await delegate.findUnique({
    where: { id },
    include: { operator: { select: { fullName: true } } },
  });
  return row ? flattenOperator(row as Record<string, unknown>) : null;
}

export interface ListParams {
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  jobDesc?: string[];
  page: number;
  pageSize: number;
}

/**
 * Builds a Prisma `where` for the list/search endpoints.
 *
 * The operator name lives only on `users` (via the `operator_id` relation), so it
 * is searched through the relation rather than a stored snapshot column.
 * Date filters use a [start, next-day) range instead of SQL `DATE()` so the
 * `created_at` index stays usable.
 */
function listWhere(
  module: ModuleConfig,
  params: ListParams,
): Record<string, unknown> {
  const info = moduleDelegate(prisma, module);
  const where: Record<string, unknown> = {};
  const and: Record<string, unknown>[] = [];

  if (params.search) {
    and.push({
      OR: [
        ...info.searchFields.map((field) => ({ [field]: { contains: params.search, mode: "insensitive" as const } })),
        { operator: { fullName: { contains: params.search, mode: "insensitive" as const } } },
      ],
    });
  }

  if (params.jobDesc && params.jobDesc.length > 0) {
    and.push({
      OR: params.jobDesc.map((value) => ({
        jobDescription: { equals: value, mode: "insensitive" as const },
      })),
    });
  }

  if (and.length > 0) {
    where.AND = and;
  }

  if (params.dateFrom || params.dateTo) {
    const createdAt = jakartaDayRange(params.dateFrom, params.dateTo);
    if (createdAt) where.createdAt = createdAt;
  }

  return where;
}

export async function listEntries(
  module: ModuleConfig,
  params: ListParams,
): Promise<{ rows: Record<string, unknown>[]; total: number }> {
  const { delegate } = moduleDelegate(prisma, module);
  const where = listWhere(module, params);

  const [total, rows] = await Promise.all([
    delegate.count({ where }),
    delegate.findMany({
      where,
      include: { operator: { select: { fullName: true } } },
      orderBy: { id: "desc" },
      take: params.pageSize,
      skip: (params.page - 1) * params.pageSize,
    }),
  ]);

  return { rows: rows.map((r) => flattenOperator(r as Record<string, unknown>)), total };
}

export async function updateEntry(
  module: ModuleConfig,
  id: number,
  values: Record<string, unknown>,
): Promise<number> {
  if (Object.keys(values).length === 0) return 0;
  const { delegate } = moduleDelegate(prisma, module);
  const res = await delegate.updateMany({ where: { id }, data: toPrismaData(values) });
  return res.count;
}

export async function deleteEntry(module: ModuleConfig, id: number): Promise<number> {
  const { delegate } = moduleDelegate(prisma, module);
  const res = await delegate.deleteMany({ where: { id } });
  return res.count;
}

/** Section A–F + output columns, present on most modules. */
export const STOP_COLUMNS = [
  "ganti_order_a",
  "repair_b",
  "material_tunggu_c",
  "operator_d",
  "maintenance_e",
  "checking_f",
] as const;
