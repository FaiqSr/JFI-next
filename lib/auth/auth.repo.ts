import { prisma } from "../prisma";
import { toWireTimestamp } from "../timezone";

/** Prisma-backed access for auth tables. */

export interface RoleRow {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRow {
  id: number;
  username: string;
  password: string;
  full_name: string;
  role_id: number;
  role_name: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface PermissionRow {
  id: number;
  code: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Maps a Prisma user (with `role` included) to the legacy snake_case wire row.
 * `is_active` stays numeric because the auth wire format is snake_case/0-1.
 */
function toUserRow(u: {
  id: number;
  username: string;
  password: string;
  fullName: string;
  roleId: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  role: { name: string };
}): UserRow {
  return {
    id: u.id,
    username: u.username,
    password: u.password,
    full_name: u.fullName,
    role_id: u.roleId,
    role_name: u.role.name,
    is_active: u.isActive ? 1 : 0,
    created_at: toWireTimestamp(u.createdAt) ?? "",
    updated_at: toWireTimestamp(u.updatedAt) ?? "",
  };
}

function toRoleRow(r: {
  id: number;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}): RoleRow {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    created_at: toWireTimestamp(r.createdAt) ?? "",
    updated_at: toWireTimestamp(r.updatedAt) ?? "",
  };
}

function toPermissionRow(p: {
  id: number;
  code: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}): PermissionRow {
  return {
    id: p.id,
    code: p.code,
    description: p.description,
    created_at: toWireTimestamp(p.createdAt) ?? "",
    updated_at: toWireTimestamp(p.updatedAt) ?? "",
  };
}

export async function findUserByUsername(username: string): Promise<UserRow | null> {
  const u = await prisma.user.findUnique({
    where: { username },
    include: { role: { select: { name: true } } },
  });
  return u ? toUserRow(u) : null;
}

export async function findUserById(id: number): Promise<UserRow | null> {
  const u = await prisma.user.findUnique({
    where: { id },
    include: { role: { select: { name: true } } },
  });
  return u ? toUserRow(u) : null;
}

export async function findRoleById(id: number): Promise<RoleRow | null> {
  const r = await prisma.role.findUnique({ where: { id } });
  return r ? toRoleRow(r) : null;
}

export async function findRoleByName(name: string): Promise<RoleRow | null> {
  const r = await prisma.role.findUnique({ where: { name } });
  return r ? toRoleRow(r) : null;
}

export async function listPermissions(): Promise<PermissionRow[]> {
  const rows = await prisma.permission.findMany({ orderBy: { code: "asc" } });
  return rows.map(toPermissionRow);
}

export async function findPermissionByCode(code: string): Promise<PermissionRow | null> {
  const p = await prisma.permission.findUnique({ where: { code } });
  return p ? toPermissionRow(p) : null;
}

/** Role-derived permission codes for a role. */
export async function rolePermissionCodes(roleId: number): Promise<string[]> {
  const rows = await prisma.rolePermission.findMany({
    where: { roleId },
    include: { permission: { select: { code: true } } },
  });
  return rows.map((r) => r.permission.code);
}

/** Per-user overrides as `{ code, effect }`. */
export async function userOverrides(userId: number): Promise<{ code: string; effect: string }[]> {
  const rows = await prisma.userPermissionOverride.findMany({
    where: { userId },
    include: { permission: { select: { code: true } } },
  });
  return rows.map((r) => ({ code: r.permission.code, effect: r.effect }));
}

export interface UserListRow {
  id: number;
  username: string;
  full_name: string;
  role_id: number;
  role_name: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export async function listUsers(params: {
  search?: string;
  limit: number;
  offset: number;
}): Promise<{ rows: UserListRow[]; total: number }> {
  const where = params.search
    ? {
        OR: [
          { username: { contains: params.search, mode: "insensitive" as const } },
          { fullName: { contains: params.search, mode: "insensitive" as const } },
          { role: { name: { contains: params.search, mode: "insensitive" as const } } },
        ],
      }
    : {};

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      include: { role: { select: { name: true } } },
      orderBy: { id: "asc" },
      take: params.limit,
      skip: params.offset,
    }),
  ]);

  return {
    rows: rows.map((u) => ({
      id: u.id,
      username: u.username,
      full_name: u.fullName,
      role_id: u.roleId,
      role_name: u.role.name,
      is_active: u.isActive ? 1 : 0,
      created_at: toWireTimestamp(u.createdAt) ?? "",
      updated_at: toWireTimestamp(u.updatedAt) ?? "",
    })),
    total,
  };
}

export async function createUser(input: {
  username: string;
  password: string;
  full_name: string;
  role_id: number;
}): Promise<number> {
  const created = await prisma.user.create({
    data: {
      username: input.username,
      password: input.password,
      fullName: input.full_name,
      roleId: input.role_id,
      isActive: true,
    },
    select: { id: true },
  });
  return created.id;
}

export async function updateUser(
  id: number,
  patch: { username?: string; password?: string; full_name?: string; role_id?: number },
): Promise<void> {
  const data: Record<string, unknown> = {};
  if (patch.username !== undefined) data.username = patch.username;
  if (patch.password !== undefined) data.password = patch.password;
  if (patch.full_name !== undefined) data.fullName = patch.full_name;
  if (patch.role_id !== undefined) data.roleId = patch.role_id;
  if (Object.keys(data).length === 0) return;
  await prisma.user.update({ where: { id }, data });
}

export async function deleteUser(id: number): Promise<number> {
  const res = await prisma.user.deleteMany({ where: { id } });
  return res.count;
}

/** Enables/disables an account (used by the deactivate flow). */
export async function setUserActive(id: number, isActive: boolean): Promise<void> {
  await prisma.user.update({ where: { id }, data: { isActive } });
}

export interface DirectoryRow {
  id: number;
  username: string;
  full_name: string;
  role_name: string;
  is_active: number;
}

export async function listDirectory(params: {
  roleName?: string;
  limit: number;
  offset: number;
}): Promise<{ rows: DirectoryRow[]; total: number }> {
  const where = params.roleName ? { role: { name: params.roleName } } : {};

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      include: { role: { select: { name: true } } },
      orderBy: { id: "asc" },
      take: params.limit,
      skip: params.offset,
    }),
  ]);

  return {
    rows: rows.map((u) => ({
      id: u.id,
      username: u.username,
      full_name: u.fullName,
      role_name: u.role.name,
      is_active: u.isActive ? 1 : 0,
    })),
    total,
  };
}

/** All users (id -> full_name) used for operator name resolution. */
export async function allUserNames(): Promise<{ id: number; full_name: string }[]> {
  const rows = await prisma.user.findMany({ select: { id: true, fullName: true } });
  return rows.map((r) => ({ id: r.id, full_name: r.fullName }));
}

export async function listRoles(params: {
  search?: string;
  limit: number;
  offset: number;
}): Promise<{ rows: RoleRow[]; total: number }> {
  const where = params.search
    ? { OR: [{ name: { contains: params.search, mode: "insensitive" as const } }, { description: { contains: params.search, mode: "insensitive" as const } }] }
    : {};

  const [total, rows] = await Promise.all([
    prisma.role.count({ where }),
    prisma.role.findMany({
      where,
      orderBy: { id: "asc" },
      take: params.limit,
      skip: params.offset,
    }),
  ]);

  return { rows: rows.map(toRoleRow), total };
}

export async function createRole(input: {
  name: string;
  description: string | null;
}): Promise<number> {
  const created = await prisma.role.create({
    data: { name: input.name, description: input.description },
    select: { id: true },
  });
  return created.id;
}

export async function updateRole(
  id: number,
  patch: { name?: string; description?: string | null },
): Promise<void> {
  const data: Record<string, unknown> = {};
  if (patch.name !== undefined) data.name = patch.name;
  if (patch.description !== undefined) data.description = patch.description;
  if (Object.keys(data).length === 0) return;
  await prisma.role.update({ where: { id }, data });
}

export async function deleteRole(id: number): Promise<number> {
  const res = await prisma.role.deleteMany({ where: { id } });
  return res.count;
}

export async function roleNamesByIds(ids: number[]): Promise<Map<number, string>> {
  if (ids.length === 0) return new Map();
  const rows = await prisma.role.findMany({ select: { id: true, name: true } });
  return new Map(rows.map((r) => [r.id, r.name]));
}

/** All role -> permission codes, for list responses. */
export async function rolePermissionMap(): Promise<Map<number, string[]>> {
  const rows = await prisma.rolePermission.findMany({
    select: { roleId: true, permission: { select: { code: true } } },
  });
  const map = new Map<number, string[]>();
  for (const row of rows) {
    const list = map.get(row.roleId) ?? [];
    list.push(row.permission.code);
    map.set(row.roleId, list);
  }
  return map;
}

export async function replaceRolePermissions(roleId: number, codes: string[]): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId } });
    if (codes.length === 0) return;
    const perms = await tx.permission.findMany({
      where: { code: { in: codes } },
      select: { id: true },
    });
    if (perms.length === 0) return;
    await tx.rolePermission.createMany({
      data: perms.map((p) => ({ roleId, permissionId: p.id })),
      skipDuplicates: true,
    });
  });
}

export async function replaceUserOverrides(
  userId: number,
  overrides: { code: string; effect: "ALLOW" | "DENY" }[],
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.userPermissionOverride.deleteMany({ where: { userId } });
    if (overrides.length === 0) return;
    const perms = await tx.permission.findMany({
      where: { code: { in: overrides.map((o) => o.code) } },
      select: { id: true, code: true },
    });
    const idByCode = new Map(perms.map((p) => [p.code, p.id]));
    const data = overrides.flatMap((o) => {
      const permissionId = idByCode.get(o.code);
      return permissionId === undefined ? [] : [{ userId, permissionId, effect: o.effect }];
    });
    if (data.length === 0) return;
    await tx.userPermissionOverride.createMany({ data, skipDuplicates: true });
  });
}
