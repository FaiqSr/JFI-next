import * as repo from "./auth.repo";

/**
 * Auth wire-shape utilities.
 *
 * Pure mappers + permission algebra shared by the auth route handlers. The
 * routes own the orchestration (repo calls, validation, error mapping).
 */

export interface PublicUser {
  id: number;
  username: string;
  full_name: string;
  role_id: number;
  role_name: string;
  permissions: string[];
  created_at: Date | string;
  updated_at: Date | string;
}

export interface DirectoryUser {
  id: number;
  username: string;
  full_name: string;
  role_name: string;
  is_active: boolean;
}

export interface RoleDto {
  id: number;
  name: string;
  description: string | null;
  created_at: Date | string;
  updated_at: Date | string;
  permissions: string[];
}

export interface PermissionDto {
  id: number;
  code: string;
  description: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export function toPublicUser(user: repo.UserRow, permissions: string[]): PublicUser {
  return {
    id: Number(user.id),
    username: user.username,
    full_name: user.full_name,
    role_id: Number(user.role_id),
    role_name: user.role_name,
    permissions,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

/** Applies DENY-then-ALLOW override order over a set of role permission codes. */
export function applyOverrides(
  roleCodes: string[],
  overrides: { code: string; effect: string }[],
): string[] {
  const result = new Set(roleCodes);
  for (const o of overrides) if (o.effect === "DENY") result.delete(o.code);
  for (const o of overrides) if (o.effect === "ALLOW") result.add(o.code);
  return [...result];
}

/** Resolves the effective permission set for a user (role codes + overrides). */
export async function computeEffectivePermissions(
  userId: number,
  roleId: number,
): Promise<string[]> {
  const roleCodes = await repo.rolePermissionCodes(roleId);
  const overrides = await repo.userOverrides(userId);
  return applyOverrides(roleCodes, overrides);
}
