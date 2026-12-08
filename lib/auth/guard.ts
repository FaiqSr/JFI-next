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
import { ACCESS_COOKIE_NAME, getCookieValue } from "./cookies";
import { verifyAccessToken, type AccessTokenPayload } from "./jwt";

export interface AuthUser {
  id: number;
  username: string;
  role_id: number;
  role_name: string;
  permissions: string[];
}

export function authenticate(req: Request): AuthUser {
  const header = req.headers.get("authorization");
  let token: string | null = null;

  if (header !== null) {
    if (!/^Bearer\s+/i.test(header.trim())) {
      throw new AppError("Authorization header missing or malformed", 401);
    }
    token = header.trim().replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      throw new AppError("Authorization token is empty", 401);
    }
  } else {
    token = getCookieValue(req, ACCESS_COOKIE_NAME);
    if (!token) {
      throw new AppError("Authorization header missing or malformed", 401);
    }
  }

  const payload = verifyAccessToken(token);
  if (!payload) {
    throw new AppError("Invalid or expired access token", 401);
  }
  return toAuthUser(payload);
}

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

export function requirePermission(user: AuthUser, ...codes: string[]): void {
  if (!user) throw new AppError("Not authenticated", 401);
  if (isAdminBypass(user)) return;
  if (codes.some((code) => user.permissions.includes(code))) return;
  throw new AppError("Permission required", 403);
}

export function userAreas(user: AuthUser): ModuleCode[] {
  return permittedAreas(user.permissions);
}

export function hasAnyAreaRule(user: AuthUser, code: ModuleCode): boolean {
  if (isAdminBypass(user)) return true;
  return userAreas(user).includes(code);
}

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

export function enforceModuleArea(user: AuthUser, moduleCode: ModuleCode): void {
  if (isAdminBypass(user)) return;
  if (hasAnyAreaRule(user, moduleCode)) return;
  throw new AppError("Production area is not authorized", 403);
}

export function scopedArea(user: AuthUser): ModuleCode | undefined {
  if (isAdminBypass(user)) return undefined;
  const areas = userAreas(user);
  return areas.length === 1 ? areas[0] : undefined;
}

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
