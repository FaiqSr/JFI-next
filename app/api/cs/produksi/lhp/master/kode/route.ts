import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { AppError, buildPagination, csError } from "@/lib/http";
import { authenticate, enforceLhpArea, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { toWireTimestamp } from "@/lib/timezone";
import {
  MASTER_LIST_SCHEMA,
  KODE_KEY_SCHEMA,
  KODE_WRITE_SCHEMA,
  KODE_UPDATE_SCHEMA,
} from "@/lib/validation/lhp.schema";
import * as repo from "@/lib/lhp/lhp-master.repo";
import { invalidateKodeIndex } from "@/lib/lhp/lhp-row";
import type { KodeWrite } from "@/lib/validation/lhp.schema";

interface KodeKey {
  area: string;
  kode: string;
  sizeNorm: string;
  proses: string;
}

function normalizeKey(key: {
  area: string;
  kode: string;
  sizeNorm?: string;
  proses?: string;
}): KodeKey {
  return {
    area: key.area,
    kode: key.kode.trim(),
    sizeNorm: key.sizeNorm ?? "",
    proses: key.proses ?? "",
  };
}

function toKodeDto(row: Record<string, unknown>): Record<string, unknown> {
  return {
    area: row.area,
    kode: row.kode,
    sizeNorm: row.size_norm,
    proses: row.proses,
    namaMc: row.nama_mc,
    size: row.size,
    className: row.class_name,
    st: row.st === null || row.st === undefined ? null : Number(row.st),
    updatedAt: row.updated_at instanceof Date ? toWireTimestamp(row.updated_at) : row.updated_at,
  };
}

/** GET /api/cs/produksi/lhp/master/kode  (lhp:master:read + area) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_MASTER_READ);
    const query = MASTER_LIST_SCHEMA.parse(Object.fromEntries(searchParams));
    enforceLhpArea(user, query.area);

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { rows, total } = await repo.listKode({
      area: query.area,
      search: query.search,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });
    return jsonResponse(
      { data: rows.map(toKodeDto), pagination: buildPagination(page, pageSize, total) },
      200,
    );
  },
  { envelope: "cs" },
);

/** POST /api/cs/produksi/lhp/master/kode  (lhp:master:manage + area) */
export const POST = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_MASTER_MANAGE);
    const input = KODE_WRITE_SCHEMA.parse(await body());
    enforceLhpArea(user, input.area);

    const key = normalizeKey({
      area: input.area,
      kode: input.kode,
      sizeNorm: input.sizeNorm,
      proses: input.proses,
    });

    const existing = await repo.findKode(key);
    if (existing) {
      throw new AppError("A KODE row with the same area/kode/size_norm/proses already exists", 409);
    }

    await repo.insertKode({
      area: key.area,
      kode: key.kode,
      size_norm: key.sizeNorm,
      proses: key.proses,
      nama_mc: input.namaMc.trim(),
      size: (input.size ?? "").trim(),
      class_name: input.className === undefined ? null : input.className,
      st: input.st === undefined ? null : input.st,
    });
    invalidateKodeIndex(key.area);

    return jsonResponse({ message: `KODE ${input.kode} data created successfully` }, 201);
  },
  { envelope: "cs" },
);

/** PUT /api/cs/produksi/lhp/master/kode  (lhp:master:manage + area) */
export const PUT = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_MASTER_MANAGE);
    const raw = await body();
    if (!raw || typeof raw !== "object") return csError("key is required", 400);
    const { key: keyInput, data } = KODE_UPDATE_SCHEMA.parse(raw);
    enforceLhpArea(user, keyInput.area);

    const key = normalizeKey(keyInput);
    const existing = await repo.findKode(key);
    if (!existing) throw new AppError("KODE record not found", 404);

    const newKey = normalizeKey({
      area: key.area, // area is never changed
      kode: data.kode,
      sizeNorm: data.sizeNorm,
      proses: data.proses,
    });

    // A collision only matters when the composite key actually changes; updating
    // other columns of the same row must not be reported as a duplicate.
    const keyChanged =
      newKey.kode !== key.kode || newKey.sizeNorm !== key.sizeNorm || newKey.proses !== key.proses;
    if (keyChanged) {
      const collision = await repo.findKode(newKey);
      if (collision) {
        throw new AppError("A KODE row with the same area/kode/size_norm/proses already exists", 409);
      }
    }

    const affected = await repo.updateKode(key, {
      new_kode: newKey.kode,
      new_size_norm: newKey.sizeNorm,
      new_proses: newKey.proses,
      nama_mc: data.namaMc.trim(),
      size: (data.size ?? "").trim(),
      class_name: data.className === undefined ? null : data.className,
      st: data.st === undefined ? null : data.st,
    });
    if (affected === 0) throw new AppError("KODE record not found", 404);
    invalidateKodeIndex(key.area);

    return jsonResponse({ message: `KODE ${(data as KodeWrite).kode} data updated successfully` }, 200);
  },
  { envelope: "cs" },
);

/** DELETE /api/cs/produksi/lhp/master/kode  (lhp:master:manage + area) — key in body */
export const DELETE = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_MASTER_MANAGE);
    const keyInput = KODE_KEY_SCHEMA.parse(await body());
    enforceLhpArea(user, keyInput.area);

    const key = normalizeKey(keyInput);
    const affected = await repo.deleteKode(key);
    if (affected === 0) throw new AppError("KODE record not found", 404);
    invalidateKodeIndex(key.area);

    return jsonResponse({ message: `KODE ${keyInput.kode} data deleted successfully` }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
