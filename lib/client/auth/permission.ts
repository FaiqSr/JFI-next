import type { AuthUser } from "../types";

/**
 * Helper otorisasi tunggal untuk dashboard & entry.
 * Bypass aktif bila `role_name === "ADMIN"` atau `permissions` mengandung `"*"`.
 */
export function hasPermission(user: AuthUser | null | undefined, code: string): boolean {
  if (!user) return false;
  return (
    user.role_name === "ADMIN" ||
    user.permissions.includes("*") ||
    user.permissions.includes(code)
  );
}

export const PERM = {
  DASHBOARD_ACCESS: "dashboard:access",
  PRODUCTION_ENTRY_ACCESS: "production:entry:access",
  PRODUCTION_ENTRY_CREATE: "production:entry:create",
  PRODUCTION_ENTRY_UPDATE: "production:entry:update",
  PRODUCTION_ENTRY_DELETE: "production:entry:delete",
  LHP_READ: "lhp:read",
  LHP_MASTER_READ: "lhp:master:read",
  LHP_MASTER_MANAGE: "lhp:master:manage",
  USERS_MANAGE: "users:manage",
  ROLES_MANAGE: "roles:manage",
  USERS_READ: "users:read",
} as const;

/** Menentukan rute tujuan setelah login; default ke `/dashboard` jika keduanya diizinkan. */
export function roleHome(user: AuthUser): string {
  if (hasPermission(user, PERM.DASHBOARD_ACCESS)) return "/dashboard";
  if (hasPermission(user, PERM.PRODUCTION_ENTRY_ACCESS)) return "/entry";
  return "/login";
}

export function canUseDashboard(user: AuthUser | null): boolean {
  return hasPermission(user, PERM.DASHBOARD_ACCESS);
}

export function canUseEntry(user: AuthUser | null): boolean {
  return hasPermission(user, PERM.PRODUCTION_ENTRY_ACCESS);
}
