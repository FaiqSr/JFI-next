import { withApi } from "@/lib/api-wrapper";
import { authOk, buildPagination, AppError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { ADMIN_ROLE_NAME, PERMISSIONS } from "@/lib/constants";
import { toWireTimestamp } from "@/lib/timezone";
import {
  createRoleSchema,
  updateRoleSchema,
  listRolesQuerySchema,
  extractIdFromRequest,
} from "@/lib/validation/auth.schema";
import * as repo from "@/lib/auth/auth.repo";
import type { RoleDto } from "@/lib/auth/auth-dto";

/** GET /api/auth/role  (Bearer) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    authenticate(req);
    const query = listRolesQuerySchema.parse({
      search: searchParams.get("search") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    });
    const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(query.pageSize ?? "20", 10) || 20));

    const { rows, total } = await repo.listRoles({
      search: query.search,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });
    const permMap = await repo.rolePermissionMap();
    const data: RoleDto[] = rows.map((r) => ({
      id: Number(r.id),
      name: r.name,
      description: r.description,
      created_at: r.created_at,
      updated_at: r.updated_at,
      permissions: permMap.get(Number(r.id)) ?? [],
    }));

    return authOk(data, 200, undefined, buildPagination(page, pageSize, total));
  },
  { envelope: "auth" },
);

/** POST /api/auth/role  (roles:manage) */
export const POST = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.ROLES_MANAGE);
    const input = createRoleSchema.parse(await body());

    const existing = await repo.findRoleByName(input.name);
    if (existing) throw new AppError("Role already exists", 409);
    const id = await repo.createRole({ name: input.name, description: input.description ?? null });
    const role = await repo.findRoleById(id);

    const created: RoleDto = {
      id,
      name: role?.name ?? input.name,
      description: role?.description ?? null,
      created_at: role?.created_at ?? toWireTimestamp(new Date()) ?? "",
      updated_at: role?.updated_at ?? toWireTimestamp(new Date()) ?? "",
      permissions: [],
    };
    return authOk(created, 201, "Role created successfully");
  },
  { envelope: "auth" },
);

/** PATCH /api/auth/role?id=  (roles:manage) */
export const PATCH = withApi(
  async ({ req, searchParams, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.ROLES_MANAGE);
    const raw = await body();
    const id = extractIdFromRequest(searchParams, raw);
    if (id === null) {
      throw new AppError('A valid positive integer "id" is required (query or body)', 400);
    }
    const patch = updateRoleSchema.parse(raw);

    const role = await repo.findRoleById(id);
    if (!role) throw new AppError("Role not found", 404);

    if (patch.name !== undefined && role.name === ADMIN_ROLE_NAME && patch.name !== ADMIN_ROLE_NAME) {
      throw new AppError('The "ADMIN" role cannot be renamed', 400);
    }
    if (patch.name !== undefined && patch.name !== role.name) {
      const taken = await repo.findRoleByName(patch.name);
      if (taken && Number(taken.id) !== id) throw new AppError("Role already exists", 409);
    }

    await repo.updateRole(id, patch);
    const updated = await repo.findRoleById(id);
    const permMap = await repo.rolePermissionMap();
    const data: RoleDto = {
      id,
      name: updated?.name ?? role.name,
      description: updated?.description ?? null,
      created_at: updated?.created_at ?? role.created_at,
      updated_at: updated?.updated_at ?? role.updated_at,
      permissions: permMap.get(id) ?? [],
    };
    return authOk(data, 200, "Role updated successfully");
  },
  { envelope: "auth" },
);

/** DELETE /api/auth/role?id=  (roles:manage) */
export const DELETE = withApi(
  async ({ req, searchParams, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.ROLES_MANAGE);
    const raw = await body();
    const id = extractIdFromRequest(searchParams, raw);
    if (id === null) {
      throw new AppError('A valid positive integer "id" is required (query or body)', 400);
    }

    const role = await repo.findRoleById(id);
    if (!role) throw new AppError("Role not found", 404);
    if (role.name === ADMIN_ROLE_NAME) {
      throw new AppError('The "ADMIN" role cannot be deleted', 400);
    }
    await repo.deleteRole(id);

    return authOk(null, 200, `Role ${id} deleted successfully`);
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
