import { AppError } from "../http";
import { AREA_EXPORT_CAP, MODULES, MODULE_ORDER, type ModuleConfig, type ModuleKey } from "../constants";
import { buildPagination, type Pagination } from "../http";
import * as repo from "./produksi.repo";
import { resolveJoinedName } from "../operator-name";
import { createAuditLog } from "../log.service";
import { getProfile } from "../auth/auth.service";
import { isValidDate } from "../utils";
import { MODULE_SCHEMAS } from "../validation/produksi.schema";

/** Production entry domain service — mirrors csServices `produksi.service`. */

export interface EntryListResult {
  data: repo.EntryRow[];
  pagination: Pagination;
}

/**
 * Resolves the caller's display name for the audit log. The name is NOT
 * persisted on the entry — it is read from `users.full_name` via the FK.
 */
async function resolveSelfName(userId: number, username: string): Promise<string> {
  try {
    const profile = await getProfile(userId);
    return profile.full_name || username;
  } catch {
    return username;
  }
}

export async function createEntry(
  module: ModuleConfig,
  payload: Record<string, unknown>,
  user: { id: number; username: string },
): Promise<void> {
  const values = repo.payloadToColumns(payload, { operatorId: user.id });
  const actor = await resolveSelfName(user.id, user.username);

  let id: number;
  try {
    id = await repo.insertEntry(module, values);
  } catch (err) {
    // A dangling operator_id (user deleted after token issue) is an auth problem, not a 500.
    const e = err as { code?: string };
    if (e?.code === "ER_NO_REFERENCED_ROW_2" || e?.code === "ER_NO_REFERENCED_ROW") {
      throw new AppError("Operator account is no longer valid", 401);
    }
    throw err;
  }

  createAuditLog({
    tableName: module.table,
    action: "INSERT",
    recordId: id,
    newData: values,
    actor,
  });
}

export async function listEntries(
  module: ModuleConfig,
  params: {
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    page: number;
    pageSize: number;
  },
): Promise<EntryListResult> {
  if (params.dateFrom && !isValidDate(params.dateFrom)) {
    throw new AppError("dateFrom must be a valid date in YYYY-MM-DD format", 400);
  }
  if (params.dateTo && !isValidDate(params.dateTo)) {
    throw new AppError("dateTo must be a valid date in YYYY-MM-DD format", 400);
  }

  const { rows, total } = await repo.listEntries(module, params);

  // The name comes solely from the `users` LEFT JOIN on `operator_id`.
  const data = rows.map((row) => {
    const wire = repo.toWire(row);
    wire.namaOperator = resolveJoinedName(wire.operatorFullName);
    delete wire.operatorFullName;
    return wire;
  });

  return { data, pagination: buildPagination(params.page, params.pageSize, total) };
}

export interface EntryExportResult {
  data: repo.EntryRow[];
  truncated: boolean;
}

/**
 * Full-area export feed for the dashboard's Excel button. Mirrors `listEntries`
 * but skips pagination and uses a large cap so the workbook holds every row for
 * the active date/search filter. `truncated` is true when the cap clipped the
 * result so the UI can warn instead of silently dropping rows.
 */
export async function exportEntries(
  module: ModuleConfig,
  params: { search?: string; dateFrom?: string; dateTo?: string },
): Promise<EntryExportResult> {
  if (params.dateFrom && !isValidDate(params.dateFrom)) {
    throw new AppError("dateFrom must be a valid date in YYYY-MM-DD format", 400);
  }
  if (params.dateTo && !isValidDate(params.dateTo)) {
    throw new AppError("dateTo must be a valid date in YYYY-MM-DD format", 400);
  }

  const { rows, total } = await repo.listEntries(module, {
    search: params.search,
    dateFrom: params.dateFrom,
    dateTo: params.dateTo,
    page: 1,
    pageSize: AREA_EXPORT_CAP,
  });

  const data = rows.map((row) => {
    const wire = repo.toWire(row);
    wire.namaOperator = resolveJoinedName(wire.operatorFullName);
    delete wire.operatorFullName;
    return wire;
  });

  return { data, truncated: total > data.length };
}

export async function updateEntry(
  module: ModuleConfig,
  id: number,
  payload: Record<string, unknown>,
  actor: string,
): Promise<void> {
  const existing = await repo.findEntryById(module, id);
  if (!existing) throw new AppError(`${module.label} record not found`, 404);

  // Identity is never changed: drop the operator column from the update.
  const values = repo.payloadToColumns(payload, { operatorId: 0 });
  delete values.operator_id;

  /**
   * Re-apply the create schema's cross-field rules (e.g. "Noted Jobdesc is
   * required when Job Description = Tidak Ada Pilihan") to the *merged* record.
   *
   * The update schema is a partial of the base shape, so it validates field
   * types only. Without this step a partial edit could leave a row in a state
   * the create endpoint would have rejected.
   */
  const merged: Record<string, unknown> = { ...repo.toWire(existing) };
  for (const [column, value] of Object.entries(values)) {
    merged[column.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())] = value;
  }
  const createSchema = MODULE_SCHEMAS[module.slug];
  createSchema.parse(merged);

  // `existing` was already loaded above, so the record is known to exist. An
  // update with no writable columns (every submitted field was dropped) is a
  // legitimate no-op — do NOT report it as "record not found".
  if (Object.keys(values).length === 0) return;

  const affected = await repo.updateEntry(module, id, values);
  if (affected === 0) throw new AppError(`${module.label} record not found`, 404);

  createAuditLog({
    tableName: module.table,
    action: "UPDATE",
    recordId: id,
    oldData: existing,
    newData: values,
    actor,
  });
}

export async function deleteEntryRecord(
  module: ModuleConfig,
  id: number,
  actor: string,
): Promise<void> {
  const existing = await repo.findEntryById(module, id);
  if (!existing) throw new AppError(`${module.label} record not found`, 404);

  const affected = await repo.deleteEntry(module, id);
  if (affected === 0) throw new AppError(`${module.label} record not found`, 404);

  createAuditLog({
    tableName: module.table,
    action: "DELETE",
    recordId: id,
    oldData: existing,
    actor,
  });
}

/* ─────────────────────────── recent history (self) ─────────────────────────── */

export interface RecentHistoryItem {
  module: string;
  operatorId: number | null;
  namaOperator: string;
  soNo: string | null;
  productName: string | null;
  jobDescription: string | null;
  size: string | null;
  class: string | null;
  finishGoodFG: number | null;
  timeStart: string | null;
  timeEnd: string | null;
  createdAt: string | null;
}

export async function recentHistory(
  userId: number,
  params: { dateFrom?: string; dateTo?: string; page: number; pageSize: number },
): Promise<{ data: RecentHistoryItem[]; pagination: Pagination }> {
  if (params.dateFrom && !isValidDate(params.dateFrom)) {
    throw new AppError("dateFrom must be a valid date in YYYY-MM-DD format", 400);
  }
  if (params.dateTo && !isValidDate(params.dateTo)) {
    throw new AppError("dateTo must be a valid date in YYYY-MM-DD format", 400);
  }

  const items: RecentHistoryItem[] = [];
  for (const key of MODULE_ORDER) {
    const mod = MODULES[key];
    const { rows } = await repo.listEntries(mod, {
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      page: 1,
      // A generous window per module; final pagination happens after the merge.
      pageSize: 1000,
    });
    for (const row of rows) {
      if (Number(row.operator_id) !== userId) continue;
      const wire = repo.toWire(row);
      items.push({
        module: mod.code,
        operatorId: Number(row.operator_id),
        namaOperator: resolveJoinedName(wire.operatorFullName),
        soNo: (row.so_no as string) ?? null,
        productName: (row.product_name as string | undefined) ?? null,
        jobDescription: (row.job_description as string) ?? null,
        size: (row.size as string | undefined) ?? null,
        class: (row.class as string | undefined) ?? null,
        finishGoodFG: (wire[mod.fgColumn === "fg" ? "fg" : "finishGoodFG"] as number | null) ?? null,
        timeStart: (wire.timeStart as string | null) ?? null,
        timeEnd: (wire.timeEnd as string | null) ?? null,
        createdAt: (wire.createdAt as string | null) ?? null,
      });
    }
  }

  items.sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));

  const total = items.length;
  const start = (params.page - 1) * params.pageSize;
  const data = items.slice(start, start + params.pageSize);
  return { data, pagination: buildPagination(params.page, params.pageSize, total) };
}

export function moduleBySlugOrThrow(slug: string): ModuleConfig {
  const mod = MODULE_ORDER.map((k) => MODULES[k]).find((m) => m.slug === slug);
  if (!mod) throw new AppError(`Unknown module: ${slug}`, 404);
  return mod;
}

export type { ModuleKey };
