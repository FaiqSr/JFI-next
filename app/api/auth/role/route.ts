import { withApi } from "@/lib/api-wrapper";
import { authOk, buildPagination, AppError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import {
  createRoleSchema,
  updateRoleSchema,
  listRolesQuerySchema,
  extractIdFromRequest,
} from "@/lib/validation/auth.schema";
import * as authService from "@/lib/auth/auth.service";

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
    const { rows, total } = await authService.listRoles({
      search: query.search,
      page,
      pageSize,
    });
    return authOk(rows, 200, undefined, buildPagination(page, pageSize, total));
  },
  { envelope: "auth" },
);

/** POST /api/auth/role  (roles:manage) */
export const POST = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.ROLES_MANAGE);
    const input = createRoleSchema.parse(await body());
    const created = await authService.createRole(input);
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
    const updated = await authService.updateRole(id, patch);
    return authOk(updated, 200, "Role updated successfully");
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
    await authService.deleteRole(id);
    return authOk(null, 200, `Role ${id} deleted successfully`);
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
