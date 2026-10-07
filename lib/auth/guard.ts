import { AppError } from "../http";
import { ADMIN_ROLE_NAME, FOREMAN_ROLE_TO_AREA, type LhpArea, type ModuleCode } from "../constants";
import { verifyAccessToken, type AccessTokenPayload } from "./jwt";

/**
 * Authentication + permission guards, mirroring the legacy middleware.
 *
 * `requirePermission` passes when role_name === 'ADMIN', permissions include '*',
 * or one of the requested codes is present. Otherwise 403 "Permission required".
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

/**
 * Foreman area scoping. ADMIN / '*' bypass. A foreman role mapped to a different
 * area than requested -> 403. `FOREMAN_DJG` maps to DJG (not an LHP area) so it
 * cannot read any LHP area.
 */
export function enforceLhpArea(user: AuthUser, area: string | undefined | null): void {
  if (isAdminBypass(user)) return;
  const scoped = FOREMAN_ROLE_TO_AREA[user.role_name];
  if (!scoped) return;
  if (!area || scoped !== area) {
    throw new AppError("Report area is not authorized for this foreman", 403);
  }
}

/** True when the caller is a foreman restricted to a specific area. */
export function foremanArea(user: AuthUser): ModuleCode | null {
  if (isAdminBypass(user)) return null;
  return FOREMAN_ROLE_TO_AREA[user.role_name] ?? null;
}

/**
 * Production module scoping. ADMIN / '*' bypass. A foreman role mapped to a
 * different area than requested -> 403. Non-foreman roles pass through (their
 * access is governed by the permission checks instead).
 */
export function enforceModuleArea(user: AuthUser, moduleCode: ModuleCode): void {
  if (isAdminBypass(user)) return;
  const scoped = FOREMAN_ROLE_TO_AREA[user.role_name];
  if (!scoped) return;
  if (scoped !== moduleCode) {
    throw new AppError("Production area is not authorized for this foreman", 403);
  }
}

export function isLhpArea(value: string): value is LhpArea {
  return value === "RING_1" || value === "RING_2" || value === "RING_3" || value === "SE";
}

export type { AccessTokenPayload };
