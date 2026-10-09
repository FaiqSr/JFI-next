import { withApi } from "@/lib/api-wrapper";
import { authOk, AppError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import {
  setUserOverridesSchema,
  extractUserIdFromRequest,
} from "@/lib/validation/auth.schema";
import * as repo from "@/lib/auth/auth.repo";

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

    const userId = requireUserId(searchParams);
    const target = await repo.findUserById(userId);
    if (!target) throw new AppError("User not found", 404);
    const overrides = await repo.userOverrides(userId);

    return authOk({ user_id: userId, overrides }, 200);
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

    const target = await repo.findUserById(userId);
    if (!target) throw new AppError("User not found", 404);

    // Deduplicate (last entry wins).
    const dedup = new Map<string, "ALLOW" | "DENY">();
    for (const o of overrides) dedup.set(o.code, o.effect);

    const known = await repo.listPermissions();
    const knownCodes = new Set(known.map((p) => p.code));
    for (const code of dedup.keys()) {
      if (!knownCodes.has(code)) throw new AppError(`Unknown permission code: ${code}`, 400);
    }

    const normalized = [...dedup.entries()].map(([code, effect]) => ({ code, effect }));
    await repo.replaceUserOverrides(userId, normalized);

    return authOk({ user_id: userId, overrides: normalized }, 200, "User permission overrides updated successfully");
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
