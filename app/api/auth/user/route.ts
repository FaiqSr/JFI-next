import { withApi } from "@/lib/api-wrapper";
import { authOk, buildPagination, AppError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { hashPassword } from "@/lib/auth/password";
import {
  createUserSchema,
  updateUserSchema,
  listUsersQuerySchema,
  extractIdFromRequest,
  extractUserIdFromRequest,
} from "@/lib/validation/auth.schema";
import {
  applyOverrides,
  computeEffectivePermissions,
  toPublicUser,
  type PublicUser,
} from "@/lib/auth/auth-dto";
import * as repo from "@/lib/auth/auth.repo";

async function getUserById(id: number): Promise<PublicUser> {
  const user = await repo.findUserById(id);
  if (!user) throw new AppError("User not found", 404);
  const permissions = await computeEffectivePermissions(user.id, user.role_id);
  return toPublicUser(user, permissions);
}

/** POST /api/auth/user  (users:manage) */
export const POST = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.USERS_MANAGE);
    const input = createUserSchema.parse(await body());

    const existing = await repo.findUserByUsername(input.username);
    if (existing) throw new AppError("Username already taken", 409);

    const role = await repo.findRoleById(input.role_id);
    if (!role) throw new AppError("Role does not exist", 400);

    const passwordHash = await hashPassword(input.password);
    const id = await repo.createUser({ ...input, password: passwordHash });
    const created = await getUserById(id);

    return authOk(created, 201, "User created successfully");
  },
  { envelope: "auth" },
);

/** GET /api/auth/user  (users:manage) — single when ?user_id=, else paginated list */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.USERS_MANAGE);

    const query = listUsersQuerySchema.parse({
      user_id: searchParams.get("user_id") ?? undefined,
      search: searchParams.get("search") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    });

    if (query.user_id !== undefined) {
      const userId = extractUserIdFromRequest(searchParams);
      if (userId === null) {
        throw new AppError('A valid positive integer "user_id" is required (query)', 400);
      }
      const single = await getUserById(userId);
      return authOk(single, 200);
    }

    const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(query.pageSize ?? "20", 10) || 20));

    const { rows, total } = await repo.listUsers({
      search: query.search,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });

    // Preload the per-user override map, then apply per user.
    const overrideMap = new Map<number, { code: string; effect: string }[]>();
    for (const r of rows) overrideMap.set(Number(r.id), await repo.userOverrides(Number(r.id)));

    const data: PublicUser[] = await Promise.all(
      rows.map(async (row) => {
        const roleCodes = await repo.rolePermissionCodes(Number(row.role_id));
        const permissions = applyOverrides(roleCodes, overrideMap.get(Number(row.id)) ?? []);
        return toPublicUser({ ...row, password: "" } as repo.UserRow, permissions);
      }),
    );

    return authOk(data, 200, undefined, buildPagination(page, pageSize, total));
  },
  { envelope: "auth" },
);

/** PATCH /api/auth/user?id=  (users:manage) */
export const PATCH = withApi(
  async ({ req, searchParams, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.USERS_MANAGE);
    const raw = await body();
    const id = extractIdFromRequest(searchParams, raw);
    if (id === null) {
      throw new AppError('A valid positive integer "id" is required (query or body)', 400);
    }
    const patch = updateUserSchema.parse(raw);

    const existing = await repo.findUserById(id);
    if (!existing) throw new AppError("User not found", 404);

    if (patch.username !== undefined && patch.username !== existing.username) {
      const taken = await repo.findUserByUsername(patch.username);
      if (taken && Number(taken.id) !== id) throw new AppError("Username already taken", 409);
    }
    if (patch.role_id !== undefined) {
      const role = await repo.findRoleById(patch.role_id);
      if (!role) throw new AppError("Role does not exist", 400);
    }

    const data: typeof patch = { ...patch };
    if (patch.password !== undefined) data.password = await hashPassword(patch.password);
    await repo.updateUser(id, data);
    const updated = await getUserById(id);

    return authOk(updated, 200, "User updated successfully");
  },
  { envelope: "auth" },
);

/** DELETE /api/auth/user?id=  (users:manage) */
export const DELETE = withApi(
  async ({ req, searchParams, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.USERS_MANAGE);
    const raw = await body();
    const id = extractIdFromRequest(searchParams, raw);
    if (id === null) {
      throw new AppError('A valid positive integer "id" is required (query or body)', 400);
    }

    const affected = await repo.deleteUser(id);
    if (affected === 0) throw new AppError("User not found", 404);

    return authOk(null, 200, `User ${id} deleted successfully`);
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
