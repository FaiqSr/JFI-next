import { AppError } from "../http";
import { hashPassword, verifyPassword } from "./password";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "./jwt";
import * as repo from "./auth.repo";
import type { AuthUser } from "./guard";
import { ADMIN_ROLE_NAME } from "../constants";
import { toWireTimestamp } from "../timezone";

/** Auth domain service — ported from auth-backend `user.service` / `role.service`. */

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

/* ─────────────────────────── effective permissions ─────────────────────────── */

export async function computeEffectivePermissions(
  userId: number,
  roleId: number,
): Promise<string[]> {
  const roleCodes = await repo.rolePermissionCodes(roleId);
  const overrides = await repo.userOverrides(userId);

  const result = new Set(roleCodes);
  for (const override of overrides) {
    if (override.effect === "DENY") result.delete(override.code);
  }
  for (const override of overrides) {
    if (override.effect === "ALLOW") result.add(override.code);
  }
  return [...result];
}

async function withPermissions(user: repo.UserRow): Promise<PublicUser> {
  const permissions = await computeEffectivePermissions(user.id, user.role_id);
  return toPublicUser(user, permissions);
}

function toPublicUser(user: repo.UserRow, permissions: string[]): PublicUser {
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

/* ──────────────────────────────── login/refresh ──────────────────────────────── */

export async function login(
  username: string,
  password: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  const user = await repo.findUserByUsername(username);
  // Generic 401 for missing user, wrong password, or inactive account.
  if (!user || !(await verifyPassword(password, user.password)) || !user.is_active) {
    throw new AppError("Invalid username or password", 401);
  }

  const role = await repo.findRoleById(Number(user.role_id));
  if (!role) throw new AppError("Role does not exist", 400);

  const permissions = await computeEffectivePermissions(user.id, user.role_id);
  const accessToken = signAccessToken({
    id: user.id,
    username: user.username,
    role_id: user.role_id,
    role_name: role.name,
    permissions,
  });
  const refreshToken = signRefreshToken(user.id);
  return { accessToken, refreshToken };
}

export async function refreshAccessToken(refreshToken: string): Promise<{ accessToken: string }> {
  const payload = verifyRefreshToken(refreshToken);
  if (!payload) throw new AppError("Invalid or expired refresh token", 401);

  const userId = Number(payload.sub);
  const user = userId ? await repo.findUserById(userId) : null;
  if (!user || !user.is_active) {
    throw new AppError("Invalid or expired refresh token", 401);
  }

  const role = await repo.findRoleById(Number(user.role_id));
  if (!role) throw new AppError("Role does not exist", 400);

  const permissions = await computeEffectivePermissions(user.id, user.role_id);
  const accessToken = signAccessToken({
    id: user.id,
    username: user.username,
    role_id: user.role_id,
    role_name: role.name,
    permissions,
  });
  return { accessToken };
}

/* ──────────────────────────────── profile ──────────────────────────────── */

export async function getProfile(userId: number): Promise<PublicUser> {
  const user = await repo.findUserById(userId);
  if (!user) throw new AppError("User not found", 404);
  return withPermissions(user);
}

export async function updateProfile(
  userId: number,
  patch: { full_name?: string; password?: string },
): Promise<PublicUser> {
  const data: { full_name?: string; password?: string } = {};
  if (patch.full_name !== undefined) data.full_name = patch.full_name;
  if (patch.password !== undefined) data.password = await hashPassword(patch.password);

  const existing = await repo.findUserById(userId);
  if (!existing) throw new AppError("User not found", 404);

  await repo.updateUser(userId, data);
  return getProfile(userId);
}

export async function deleteSelf(userId: number): Promise<void> {
  const affected = await repo.deleteUser(userId);
  if (affected === 0) throw new AppError("User not found", 404);
}

export async function deactivateUser(userId: number): Promise<void> {
  const user = await repo.findUserById(userId);
  if (!user) throw new AppError("User not found", 404);
  await repo.setUserActive(userId, false);
}

/* ───────────────────────────── users (admin) ───────────────────────────── */

export async function listUsers(params: {
  search?: string;
  page: number;
  pageSize: number;
}): Promise<{ rows: PublicUser[]; total: number }> {
  const { rows, total } = await repo.listUsers({
    search: params.search,
    limit: params.pageSize,
    offset: (params.page - 1) * params.pageSize,
  });

  const overrideMap = await allUserOverrideMap(rows.map((r) => Number(r.id)));
  const withPerms = await Promise.all(
    rows.map(async (row) => {
      const roleCodes = await repo.rolePermissionCodes(Number(row.role_id));
      const permissions = applyOverrides(roleCodes, overrideMap.get(Number(row.id)) ?? []);
      return toPublicUser(
        {
          ...row,
          password: "",
        } as repo.UserRow,
        permissions,
      );
    }),
  );
  return { rows: withPerms, total };
}

async function allUserOverrideMap(
  userIds: number[],
): Promise<Map<number, { code: string; effect: string }[]>> {
  const map = new Map<number, { code: string; effect: string }[]>();
  for (const id of userIds) {
    map.set(id, await repo.userOverrides(id));
  }
  return map;
}

function applyOverrides(
  roleCodes: string[],
  overrides: { code: string; effect: string }[],
): string[] {
  const result = new Set(roleCodes);
  for (const o of overrides) if (o.effect === "DENY") result.delete(o.code);
  for (const o of overrides) if (o.effect === "ALLOW") result.add(o.code);
  return [...result];
}

export async function getUserById(id: number): Promise<PublicUser> {
  const user = await repo.findUserById(id);
  if (!user) throw new AppError("User not found", 404);
  return withPermissions(user);
}

export async function createUser(input: {
  username: string;
  password: string;
  full_name: string;
  role_id: number;
}): Promise<PublicUser> {
  const existing = await repo.findUserByUsername(input.username);
  if (existing) throw new AppError("Username already taken", 409);

  const role = await repo.findRoleById(input.role_id);
  if (!role) throw new AppError("Role does not exist", 400);

  const passwordHash = await hashPassword(input.password);
  const id = await repo.createUser({ ...input, password: passwordHash });
  return getUserById(id);
}

export async function updateUser(
  id: number,
  patch: { username?: string; full_name?: string; password?: string; role_id?: number },
): Promise<PublicUser> {
  const user = await repo.findUserById(id);
  if (!user) throw new AppError("User not found", 404);

  if (patch.username !== undefined && patch.username !== user.username) {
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
  return getUserById(id);
}

export async function deleteUser(id: number): Promise<void> {
  const affected = await repo.deleteUser(id);
  if (affected === 0) throw new AppError("User not found", 404);
}

export async function listDirectory(params: {
  roleName?: string;
  page: number;
  pageSize: number;
}): Promise<{ rows: DirectoryUser[]; total: number }> {
  const { rows, total } = await repo.listDirectory({
    roleName: params.roleName,
    limit: params.pageSize,
    offset: (params.page - 1) * params.pageSize,
  });
  return {
    rows: rows.map((r) => ({
      id: Number(r.id),
      username: r.username,
      full_name: r.full_name,
      role_name: r.role_name,
      is_active: Boolean(r.is_active),
    })),
    total,
  };
}

/* ──────────────────────── permission overrides ──────────────────────── */

export async function getOverrides(
  userId: number,
): Promise<{ user_id: number; overrides: { code: string; effect: string }[] }> {
  const user = await repo.findUserById(userId);
  if (!user) throw new AppError("User not found", 404);
  const overrides = await repo.userOverrides(userId);
  return { user_id: userId, overrides };
}

export async function setOverrides(
  userId: number,
  overrides: { code: string; effect: "ALLOW" | "DENY" }[],
): Promise<{ user_id: number; overrides: { code: string; effect: string }[] }> {
  const user = await repo.findUserById(userId);
  if (!user) throw new AppError("User not found", 404);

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
  return { user_id: userId, overrides: normalized };
}

/* ─────────────────────────────── roles ─────────────────────────────── */

export async function listRoles(params: {
  search?: string;
  page: number;
  pageSize: number;
}): Promise<{ rows: RoleDto[]; total: number }> {
  const { rows, total } = await repo.listRoles({
    search: params.search,
    limit: params.pageSize,
    offset: (params.page - 1) * params.pageSize,
  });
  const permMap = await repo.rolePermissionMap();
  return {
    rows: rows.map((r) => ({
      id: Number(r.id),
      name: r.name,
      description: r.description,
      created_at: r.created_at,
      updated_at: r.updated_at,
      permissions: permMap.get(Number(r.id)) ?? [],
    })),
    total,
  };
}

export async function createRole(input: {
  name: string;
  description?: string | null;
}): Promise<RoleDto> {
  const existing = await repo.findRoleByName(input.name);
  if (existing) throw new AppError("Role already exists", 409);
  const id = await repo.createRole({ name: input.name, description: input.description ?? null });
  const role = await repo.findRoleById(id);
  return {
    id,
    name: role?.name ?? input.name,
    description: role?.description ?? null,
    created_at: role?.created_at ?? toWireTimestamp(new Date()) ?? "",
    updated_at: role?.updated_at ?? toWireTimestamp(new Date()) ?? "",
    permissions: [],
  };
}

export async function updateRole(
  id: number,
  patch: { name?: string; description?: string | null },
): Promise<RoleDto> {
  const role = await repo.findRoleById(id);
  if (!role) throw new AppError("Role not found", 404);

  if (patch.name !== undefined && role.name === ADMIN_ROLE_NAME && patch.name !== ADMIN_ROLE_NAME) {
    throw new AppError('The "ADMIN" role cannot be renamed', 400);
  }
  if (patch.name !== undefined && patch.name !== role.name) {
    const taken = await repo.findRoleByName(patch.name);
    if (taken && Number(taken.id) !== id) throw new AppError("Role already exists", 409);
  }

  await repo.updateRole(id, patch);
  const updated = await repo.findRoleById(id);
  const permMap = await repo.rolePermissionMap();
  return {
    id,
    name: updated?.name ?? role.name,
    description: updated?.description ?? null,
    created_at: updated?.created_at ?? role.created_at,
    updated_at: updated?.updated_at ?? role.updated_at,
    permissions: permMap.get(id) ?? [],
  };
}

export async function deleteRole(id: number): Promise<void> {
  const role = await repo.findRoleById(id);
  if (!role) throw new AppError("Role not found", 404);
  if (role.name === ADMIN_ROLE_NAME) {
    throw new AppError('The "ADMIN" role cannot be deleted', 400);
  }
  await repo.deleteRole(id);
}

export async function listPermissions(): Promise<PermissionDto[]> {
  const rows = await repo.listPermissions();
  return rows.map((r) => ({
    id: Number(r.id),
    code: r.code,
    description: r.description,
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));
}

export async function setRolePermissions(
  roleId: number,
  permissions: string[],
): Promise<{ role_id: number; permissions: string[] }> {
  const role = await repo.findRoleById(roleId);
  if (!role) throw new AppError("Role not found", 404);

  const dedup = [...new Set(permissions)];
  const known = new Set((await repo.listPermissions()).map((p) => p.code));
  for (const code of dedup) {
    if (!known.has(code)) throw new AppError(`Unknown permission code: ${code}`, 400);
  }

  await repo.replaceRolePermissions(roleId, dedup);
  return { role_id: roleId, permissions: dedup };
}

/** Used by guard-adjacent code that only needs the AuthUser shape. */
export function toAuthUserFromPublic(user: PublicUser): AuthUser {
  return {
    id: user.id,
    username: user.username,
    role_id: user.role_id,
    role_name: user.role_name,
    permissions: user.permissions,
  };
}
