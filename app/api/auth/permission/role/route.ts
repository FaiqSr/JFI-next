import { withApi } from "@/lib/api-wrapper";
import { authOk, AppError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { setRolePermissionsSchema, extractIdFromRequest } from "@/lib/validation/auth.schema";
import * as authService from "@/lib/auth/auth.service";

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
    const data = await authService.setRolePermissions(id, permissions);
    return authOk(data, 200, "Role permissions updated successfully");
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
