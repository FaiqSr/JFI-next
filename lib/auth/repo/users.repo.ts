import { prisma } from "@/lib/prisma";
import { toWireTimestamp } from "@/lib/timezone";
import { toUserRow, type DirectoryRow, type UserListRow, type UserRow } from "./mappers";

export async function findUserByUsername(username: string): Promise<UserRow | null> {
  const user = await prisma.user.findUnique({
    where: { username },
    include: { role: { select: { name: true } } },
  });
  return user ? toUserRow(user) : null;
}

export async function findUserById(id: number): Promise<UserRow | null> {
  const user = await prisma.user.findUnique({
    where: { id },
    include: { role: { select: { name: true } } },
  });
  return user ? toUserRow(user) : null;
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

/** Mengaktifkan atau menonaktifkan akun pengguna (alur deactivate/reactivate). */
export async function setUserActive(id: number, isActive: boolean): Promise<void> {
  await prisma.user.update({ where: { id }, data: { isActive } });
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

/** Mengambil pasangan `id -> full_name` seluruh user untuk resolusi nama operator. */
export async function allUserNames(): Promise<{ id: number; full_name: string }[]> {
  const rows = await prisma.user.findMany({ select: { id: true, fullName: true } });
  return rows.map((r) => ({ id: r.id, full_name: r.fullName }));
}
