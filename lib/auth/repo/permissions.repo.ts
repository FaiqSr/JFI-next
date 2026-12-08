import { prisma } from "@/lib/prisma";
import { toPermissionRow, type PermissionRow } from "./mappers";

export async function listPermissions(): Promise<PermissionRow[]> {
  const rows = await prisma.permission.findMany({ orderBy: { code: "asc" } });
  return rows.map(toPermissionRow);
}

export async function findPermissionByCode(code: string): Promise<PermissionRow | null> {
  const permission = await prisma.permission.findUnique({ where: { code } });
  return permission ? toPermissionRow(permission) : null;
}

/** Mengambil daftar kode permission bawaan suatu role. */
export async function rolePermissionCodes(roleId: number): Promise<string[]> {
  const rows = await prisma.rolePermission.findMany({
    where: { roleId },
    include: { permission: { select: { code: true } } },
  });
  return rows.map((r) => r.permission.code);
}

/** Mengambil daftar override permission per-user dalam bentuk `{ code, effect }`. */
export async function userOverrides(userId: number): Promise<{ code: string; effect: string }[]> {
  const rows = await prisma.userPermissionOverride.findMany({
    where: { userId },
    include: { permission: { select: { code: true } } },
  });
  return rows.map((r) => ({ code: r.permission.code, effect: r.effect }));
}

/** Mengambil peta seluruh `roleId -> kode permission[]` untuk respons daftar role. */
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
    const permissions = await tx.permission.findMany({
      where: { code: { in: codes } },
      select: { id: true },
    });
    if (permissions.length === 0) return;
    await tx.rolePermission.createMany({
      data: permissions.map((p) => ({ roleId, permissionId: p.id })),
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
    const permissions = await tx.permission.findMany({
      where: { code: { in: overrides.map((o) => o.code) } },
      select: { id: true, code: true },
    });
    const idByCode = new Map(permissions.map((p) => [p.code, p.id]));
    const data = overrides.flatMap((override) => {
      const permissionId = idByCode.get(override.code);
      return permissionId === undefined
        ? []
        : [{ userId, permissionId, effect: override.effect }];
    });
    if (data.length === 0) return;
    await tx.userPermissionOverride.createMany({ data, skipDuplicates: true });
  });
}
