import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, enforceLhpArea, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { buildPagination } from "@/lib/http";
import {
  MASTER_LIST_SCHEMA,
  KODE_KEY_SCHEMA,
  KODE_WRITE_SCHEMA,
  KODE_UPDATE_SCHEMA,
} from "@/lib/validation/lhp.schema";
import * as masterService from "@/lib/lhp/lhp-master.service";

/** GET /api/cs/produksi/lhp/master/kode  (lhp:master:read + area) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_MASTER_READ);
    const query = MASTER_LIST_SCHEMA.parse(Object.fromEntries(searchParams));
    enforceLhpArea(user, query.area);

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { data, total } = await masterService.listKode({
      area: query.area,
      search: query.search,
      page,
      pageSize,
    });
    return jsonResponse({ data, pagination: buildPagination(page, pageSize, total) }, 200);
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

    await masterService.createKode(input);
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
    const { key, data } = KODE_UPDATE_SCHEMA.parse(raw);
    enforceLhpArea(user, key.area);

    await masterService.updateKode(key, data);
    return jsonResponse({ message: `KODE ${data.kode} data updated successfully` }, 200);
  },
  { envelope: "cs" },
);

/** DELETE /api/cs/produksi/lhp/master/kode  (lhp:master:manage + area) — key in body */
export const DELETE = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_MASTER_MANAGE);
    const key = KODE_KEY_SCHEMA.parse(await body());
    enforceLhpArea(user, key.area);

    await masterService.deleteKode(key);
    return jsonResponse({ message: `KODE ${key.kode} data deleted successfully` }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
