import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { AppError, buildPagination, csError } from "@/lib/http";
import { authenticate, enforceLhpArea, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { normalizeJobdesc } from "@/lib/utils";
import { toWireTimestamp } from "@/lib/timezone";
import {
  MASTER_LIST_SCHEMA,
  MESIN_ALIAS_KEY_SCHEMA,
  MESIN_ALIAS_WRITE_SCHEMA,
  MESIN_ALIAS_UPDATE_SCHEMA,
} from "@/lib/validation/lhp.schema";
import * as repo from "@/lib/lhp/lhp-master.repo";
import { invalidateKodeIndex } from "@/lib/lhp/lhp-row";

function toAliasDto(row: Record<string, unknown>): Record<string, unknown> {
  return {
    area: row.area,
    jobdescNorm: row.jobdesc_norm,
    namaMc: row.nama_mc,
    updatedAt: row.updated_at instanceof Date ? toWireTimestamp(row.updated_at) : row.updated_at,
  };
}

/** GET /api/cs/produksi/lhp/master/mesin-alias  (lhp:master:read + area) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_MASTER_READ);
    const query = MASTER_LIST_SCHEMA.parse(Object.fromEntries(searchParams));
    enforceLhpArea(user, query.area);

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { rows, total } = await repo.listAlias({
      area: query.area,
      search: query.search,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });
    return jsonResponse(
      { data: rows.map(toAliasDto), pagination: buildPagination(page, pageSize, total) },
      200,
    );
  },
  { envelope: "cs" },
);

/** POST /api/cs/produksi/lhp/master/mesin-alias  (lhp:master:manage + area) */
export const POST = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_MASTER_MANAGE);
    const input = MESIN_ALIAS_WRITE_SCHEMA.parse(await body());
    enforceLhpArea(user, input.area);

    const jobdesc = input.jobdescNorm ?? input.jobdesc;
    if (!jobdesc) throw new AppError("jobdesc is required", 400);
    const jobdescNorm = normalizeJobdesc(jobdesc);

    const existing = await repo.findAlias(input.area, jobdescNorm);
    if (existing) {
      throw new AppError("A machine alias with the same area/jobdesc already exists", 409);
    }

    await repo.insertAlias({
      area: input.area,
      jobdescNorm,
      namaMc: (input.namaMc ?? "").trim(),
    });
    invalidateKodeIndex(input.area);

    const label = input.jobdescNorm ?? input.jobdesc ?? "";
    return jsonResponse({ message: `MESIN ALIAS ${label} data created successfully` }, 201);
  },
  { envelope: "cs" },
);

/** PUT /api/cs/produksi/lhp/master/mesin-alias  (lhp:master:manage + area) */
export const PUT = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_MASTER_MANAGE);
    const raw = await body();
    if (!raw || typeof raw !== "object" || !("key" in raw)) return csError("key is required", 400);
    const { key, data } = MESIN_ALIAS_UPDATE_SCHEMA.parse(raw);
    enforceLhpArea(user, key.area);

    const oldJobdesc = key.jobdescNorm ?? key.jobdesc;
    if (!oldJobdesc) throw new AppError("key is required", 400);
    const oldNorm = normalizeJobdesc(oldJobdesc);

    const existing = await repo.findAlias(key.area, oldNorm);
    if (!existing) throw new AppError("Machine alias record not found", 404);

    const newJobdesc = data.jobdescNorm ?? data.jobdesc;
    if (!newJobdesc) throw new AppError("jobdesc is required", 400);
    const newNorm = normalizeJobdesc(newJobdesc);

    if (newNorm !== oldNorm) {
      const collision = await repo.findAlias(key.area, newNorm);
      if (collision) {
        throw new AppError("A machine alias with the same area/jobdesc already exists", 409);
      }
    }

    const affected = await repo.updateAlias(
      { area: key.area, jobdescNorm: oldNorm },
      {
        jobdescNorm: newNorm,
        namaMc: (data.namaMc ?? "").trim(),
      },
    );
    if (affected === 0) throw new AppError("Machine alias record not found", 404);
    invalidateKodeIndex(key.area);

    const label = key.jobdescNorm ?? key.jobdesc ?? "";
    return jsonResponse({ message: `MESIN ALIAS ${label} data updated successfully` }, 200);
  },
  { envelope: "cs" },
);

/** DELETE /api/cs/produksi/lhp/master/mesin-alias  (lhp:master:manage + area) — key in body */
export const DELETE = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_MASTER_MANAGE);
    const key = MESIN_ALIAS_KEY_SCHEMA.parse(await body());
    enforceLhpArea(user, key.area);

    const jobdesc = key.jobdescNorm ?? key.jobdesc;
    if (!jobdesc) throw new AppError("key is required", 400);
    const jobdescNorm = normalizeJobdesc(jobdesc);

    const affected = await repo.deleteAlias(key.area, jobdescNorm);
    if (affected === 0) throw new AppError("Machine alias record not found", 404);
    invalidateKodeIndex(key.area);

    const label = key.jobdescNorm ?? key.jobdesc ?? "";
    return jsonResponse({ message: `MESIN ALIAS ${label} data deleted successfully` }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
