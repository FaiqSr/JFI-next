import { withApi } from "@/lib/api-wrapper";
import { authOk, buildPagination, AppError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import {
  createUserSchema,
  updateUserSchema,
  listUsersQuerySchema,
  extractIdFromRequest,
  extractUserIdFromRequest,
} from "@/lib/validation/auth.schema";
import * as authService from "@/lib/auth/auth.service";

/** POST /api/auth/user  (users:manage) */
export const POST = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.USERS_MANAGE);
    const input = createUserSchema.parse(await body());
    const created = await authService.createUser(input);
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
      const single = await authService.getUserById(userId);
      return authOk(single, 200);
    }

    const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(query.pageSize ?? "20", 10) || 20));
    const { rows, total } = await authService.listUsers({
      search: query.search,
      page,
      pageSize,
    });

    return authOk(rows, 200, undefined, buildPagination(page, pageSize, total));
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
    const updated = await authService.updateUser(id, patch);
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
    await authService.deleteUser(id);
    return authOk(null, 200, `User ${id} deleted successfully`);
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
