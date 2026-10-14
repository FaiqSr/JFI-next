import { AppError } from "../http";
import {
  ADMIN_ROLE_NAME,
  areaPermission,
  MODULE_CODES,
  permittedAreas,
  type AreaAction,
  type LhpArea,
  type ModuleCode,
} from "../constants";
import { verifyAccessToken, type AccessTokenPayload } from "./jwt";

/**
 * Authentication + permission guards.
 *
 * Access is permission-based (rule-based), not role-based. `requirePermission`
 * passes when role_name === 'ADMIN', permissions include '*', or one of the
 * requested codes is present. Production-area access is granted per user with
 * `production:<areaSlug>:<action>` rules.
 */

export interface AuthUser {
  id: number;
  username: string;
  role_id: number;
  role_name: string;
  permissions: string[];
}

/** Extracts and verifies the Bearer token. Throws AppError(401) with legacy messages. */
export function authenticate(req: Request): AuthUser {
  const header = req.headers.get("authorization");
  if (!header || !/^Bearer\s+/i.test(header.trim())) {
    throw new AppError("Authorization header missing or malformed", 401);
  }
  const token = header.trim().replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    throw new AppError("Authorization token is empty", 401);
  }
  const payload = verifyAccessToken(token);
  if (!payload) {
    throw new AppError("Invalid or expired access token", 401);
  }
  return toAuthUser(payload);
}

/** Same as authenticate but returns null instead of throwing (for optional auth). */
export function tryAuthenticate(req: Request): AuthUser | null {
  try {
    return authenticate(req);
  } catch {
    return null;
  }
}

export function toAuthUser(payload: AccessTokenPayload): AuthUser {
  const id = Number(payload.sub);
  return {
    id: Number.isFinite(id) ? id : 0,
    username: payload.username,
    role_id: payload.role_id,
    role_name: payload.role_name,
    permissions: payload.permissions,
  };
}

export function isAdminBypass(user: AuthUser): boolean {
  return user.role_name === ADMIN_ROLE_NAME || user.permissions.includes("*");
}

/** Throws AppError(403) unless the user satisfies at least one code (or bypasses). */
export function requirePermission(user: AuthUser, ...codes: string[]): void {
  if (!user) throw new AppError("Not authenticated", 401);
  if (isAdminBypass(user)) return;
  if (codes.some((code) => user.permissions.includes(code))) return;
  throw new AppError("Permission required", 403);
}

/** Areas the caller may access (admin bypasses instead of listing areas). */
export function userAreas(user: AuthUser): ModuleCode[] {
  return permittedAreas(user.permissions);
}

/** True when the user holds ANY rule for this area (admin bypasses). */
export function hasAnyAreaRule(user: AuthUser, code: ModuleCode): boolean {
  if (isAdminBypass(user)) return true;
  return userAreas(user).includes(code);
}

/**
 * Throws AppError(403) unless the caller holds `production:<area>:<action>`.
 * `create` / `update` / `delete` also accept `production:<area>:manage`.
 */
export function requireAreaRule(user: AuthUser, code: ModuleCode, action: AreaAction): void {
  if (!user) throw new AppError("Not authenticated", 401);
  if (isAdminBypass(user)) return;
  const needed = [areaPermission(code, action)];
  if (action === "create" || action === "update" || action === "delete") {
    needed.push(areaPermission(code, "manage"));
  }
  if (needed.some((rule) => user.permissions.includes(rule))) return;
  throw new AppError(`Production area rule required: ${areaPermission(code, action)}`, 403);
}

/**
 * Production module scoping. ADMIN / '*' bypass. Every other caller must hold a
 * rule for the module. Roles no longer dictate a fixed area, so a caller with
 * several area rules may reach several areas.
 */
export function enforceModuleArea(user: AuthUser, moduleCode: ModuleCode): void {
  if (isAdminBypass(user)) return;
  if (hasAnyAreaRule(user, moduleCode)) return;
  throw new AppError("Production area is not authorized", 403);
}

/**
 * Resolves the single area the caller may read when they hold exactly one area
 * rule, or `undefined` when they may choose freely (admin, or multi-area).
 */
export function scopedArea(user: AuthUser): ModuleCode | undefined {
  if (isAdminBypass(user)) return undefined;
  const areas = userAreas(user);
  return areas.length === 1 ? areas[0] : undefined;
}

/**
 * LHP area scoping. ADMIN / '*' bypass. Callers holding production-area rules
 * may only read an area they hold; callers without area rules keep the existing
 * permission-based behaviour. `area === "ALL"` (multi-area report) is allowed
 * as long as the caller holds at least one area rule; the route narrows the
 * aggregation to the areas actually held.
 */
export function enforceLhpArea(user: AuthUser, area: string | undefined | null): void {
  if (isAdminBypass(user)) return;
  const areas = userAreas(user);
  if (areas.length === 0) return;
  if (area === "ALL") return;
  if (!area || !areas.includes(area as ModuleCode)) {
    throw new AppError("Report area is not authorized", 403);
  }
}

export function isLhpArea(value: string): value is LhpArea {
  return value === "RING_1" || value === "RING_2" || value === "RING_3" || value === "SE";
}

export { MODULE_CODES };
export type { AccessTokenPayload };
