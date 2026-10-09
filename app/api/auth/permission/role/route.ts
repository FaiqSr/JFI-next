import { withApi } from "@/lib/api-wrapper";
import { authOk, AppError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { setRolePermissionsSchema, extractIdFromRequest } from "@/lib/validation/auth.schema";
import * as repo from "@/lib/auth/auth.repo";

/** PUT /api/auth/permission/role?id=  (roles:manage) — full replace */
export const PUT = withApi(
  async ({ req, searchParams, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.ROLES_MANAGE);
    const raw = await body();
    const id = extractIdFromRequest(searchParams, raw);
    if (id === null) {
      throw new AppError('A valid positive integer "id" is required (query or body)', 400);
    }
    const { permissions } = setRolePermissionsSchema.parse(raw);

    const role = await repo.findRoleById(id);
    if (!role) throw new AppError("Role not found", 404);

    const dedup = [...new Set(permissions)];
    const known = new Set((await repo.listPermissions()).map((p) => p.code));
    for (const code of dedup) {
      if (!known.has(code)) throw new AppError(`Unknown permission code: ${code}`, 400);
    }

    await repo.replaceRolePermissions(id, dedup);
    const data = { role_id: id, permissions: dedup };
    return authOk(data, 200, "Role permissions updated successfully");
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
