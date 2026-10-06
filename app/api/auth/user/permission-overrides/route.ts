import { withApi } from "@/lib/api-wrapper";
import { authOk, AppError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import {
  setUserOverridesSchema,
  extractUserIdFromRequest,
} from "@/lib/validation/auth.schema";
import * as authService from "@/lib/auth/auth.service";

function requireUserId(searchParams: URLSearchParams): number {
  const id = extractUserIdFromRequest(searchParams);
  if (id === null) throw new AppError('A valid positive integer "user_id" is required (query)', 400);
  return id;
}

/** GET /api/auth/user/permission-overrides?user_id=  (users:manage) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.USERS_MANAGE);
    const data = await authService.getOverrides(requireUserId(searchParams));
    return authOk(data, 200);
  },
  { envelope: "auth" },
);

/** PUT /api/auth/user/permission-overrides?user_id=  (users:manage) — full replace */
export const PUT = withApi(
  async ({ req, searchParams, body }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.USERS_MANAGE);
    const userId = requireUserId(searchParams);
    const { overrides } = setUserOverridesSchema.parse(await body());
    const data = await authService.setOverrides(userId, overrides);
    return authOk(data, 200, "User permission overrides updated successfully");
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
