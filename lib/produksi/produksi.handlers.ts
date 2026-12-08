import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { AppError, buildPagination, csError } from "@/lib/http";
import { authenticate, requireAreaRule, requirePermission } from "@/lib/auth/guard";
import { AREA_EXPORT_CAP, PERMISSIONS, type ModuleConfig } from "@/lib/constants";
import { isForeignKeyError } from "@/lib/db-errors";
import { parseDateFilter, parseJobDescFilter, parsePagination } from "@/lib/utils";
import { MODULE_SCHEMAS, MODULE_UPDATE_SCHEMAS } from "@/lib/validation/produksi.schema";
import { applyOperatorName } from "@/lib/operator-name";
import * as repo from "./produksi.repo";

/**
 * Mengecek apakah error database menandakan referensi `operator_id` tidak valid
 * (mis. akun dihapus setelah token diterbitkan). Mendukung error Postgres/Prisma
 * serta kode legacy MySQL demi kompatibilitas tes lama.
 */
function isDanglingOperatorError(err: unknown): boolean {
  if (isForeignKeyError(err)) return true;
  const code = (err as { code?: string } | null)?.code;
  return code === "ER_NO_REFERENCED_ROW_2" || code === "ER_NO_REFERENCED_ROW";
}

function parsePositiveId(rawId: string | undefined): number | null {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * Membangun handler `POST` dan `GET` (daftar berpaginasi) untuk satu modul produksi.
 */
export function createModuleCollectionHandlers(mod: ModuleConfig) {
  const POST = withApi(
    async ({ req, body }) => {
      const user = authenticate(req);
      requireAreaRule(user, mod.code, "create");

      const parsed = MODULE_SCHEMAS[mod.slug].parse(await body()) as Record<string, unknown>;
      const values = repo.payloadToColumns(parsed, { operatorId: user.id });

      try {
        await repo.insertEntry(mod, values);
      } catch (err) {
        if (isDanglingOperatorError(err)) {
          throw new AppError("Operator account is no longer valid", 401);
        }
        throw err;
      }

      return jsonResponse({ message: `${mod.label} data created successfully` }, 201);
    },
    { envelope: "cs" },
  );

  const GET = withApi(
    async ({ req, searchParams }) => {
      const user = authenticate(req);
      requirePermission(user, PERMISSIONS.DASHBOARD_ACCESS);
      requireAreaRule(user, mod.code, "read");

      const { filter, error } = parseDateFilter(searchParams);
      if (error) return csError(error, 400);

      const { page, pageSize } = parsePagination(searchParams, {
        defaultPageSize: 15,
        maxPageSize: 100,
      });

      const { rows, total } = await repo.listEntries(mod, {
        search: searchParams.get("search") ?? undefined,
        dateFrom: filter.from,
        dateTo: filter.to,
        jobDesc: parseJobDescFilter(searchParams),
        page,
        pageSize,
      });

      // Nama operator diambil dari LEFT JOIN tabel `users` berdasarkan `operator_id`.
      const data = rows.map((row) => applyOperatorName(repo.toWire(row)));

      return jsonResponse({ data, pagination: buildPagination(page, pageSize, total) }, 200);
    },
    { envelope: "cs" },
  );

  return { POST, GET };
}

/**
 * Membangun handler `PUT` dan `DELETE` per-item untuk satu modul produksi.
 * `GET` per-item memang tidak disediakan (405 by design).
 */
export function createModuleItemHandlers(mod: ModuleConfig) {
  const PUT = withApi(
    async ({ req, body, params }) => {
      const user = authenticate(req);
      requireAreaRule(user, mod.code, "update");

      const id = parsePositiveId(params.id);
      if (id === null) return csError("Invalid id", 400);

      const parsed = MODULE_UPDATE_SCHEMAS[mod.slug].parse(await body()) as Record<string, unknown>;

      const existing = await repo.findEntryById(mod, id);
      if (!existing) throw new AppError(`${mod.label} record not found`, 404);

      // Identitas pembuat entri tidak pernah diubah saat edit.
      const values = repo.payloadToColumns(parsed, { operatorId: 0 });
      delete values.operator_id;

      // Terapkan ulang aturan lintas-field schema create pada data hasil gabungan
      // (mis. kolom catatan wajib terisi saat memilih "Tidak Ada Pilihan").
      const merged: Record<string, unknown> = { ...repo.toWire(existing) };
      for (const [column, value] of Object.entries(values)) {
        merged[column.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase())] = value;
      }
      MODULE_SCHEMAS[mod.slug].parse(merged);

      if (Object.keys(values).length === 0) {
        return jsonResponse({ message: `${mod.label} data updated successfully` }, 200);
      }

      const affected = await repo.updateEntry(mod, id, values);
      if (affected === 0) throw new AppError(`${mod.label} record not found`, 404);

      return jsonResponse({ message: `${mod.label} data updated successfully` }, 200);
    },
    { envelope: "cs" },
  );

  const DELETE = withApi(
    async ({ req, params }) => {
      const user = authenticate(req);
      requireAreaRule(user, mod.code, "delete");

      const id = parsePositiveId(params.id);
      if (id === null) return csError("Invalid id", 400);

      const existing = await repo.findEntryById(mod, id);
      if (!existing) throw new AppError(`${mod.label} record not found`, 404);

      const affected = await repo.deleteEntry(mod, id);
      if (affected === 0) throw new AppError(`${mod.label} record not found`, 404);

      return jsonResponse({ message: `${mod.label} data deleted successfully` }, 200);
    },
    { envelope: "cs" },
  );

  return { PUT, DELETE };
}

/**
 * Membangun handler `GET` ekspor penuh (tanpa paginasi, dibatasi `AREA_EXPORT_CAP`)
 * untuk tombol ekspor Excel di dashboard.
 */
export function createModuleExportHandler(mod: ModuleConfig) {
  return withApi(
    async ({ req, searchParams }) => {
      const user = authenticate(req);
      requirePermission(user, PERMISSIONS.DASHBOARD_ACCESS);
      requireAreaRule(user, mod.code, "read");

      const { filter, error } = parseDateFilter(searchParams);
      if (error) return csError(error, 400);

      const { rows, total } = await repo.listEntries(mod, {
        search: searchParams.get("search") ?? undefined,
        dateFrom: filter.from,
        dateTo: filter.to,
        jobDesc: parseJobDescFilter(searchParams),
        page: 1,
        pageSize: AREA_EXPORT_CAP,
      });

      const data = rows.map((row) => applyOperatorName(repo.toWire(row)));

      return jsonResponse({ data, truncated: total > data.length }, 200);
    },
    { envelope: "cs", heavy: true },
  );
}
