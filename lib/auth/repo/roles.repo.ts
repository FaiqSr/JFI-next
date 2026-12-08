import { prisma } from "@/lib/prisma";
import { toRoleRow, type RoleRow } from "./mappers";

export async function findRoleById(id: number): Promise<RoleRow | null> {
  const role = await prisma.role.findUnique({ where: { id } });
  return role ? toRoleRow(role) : null;
}

export async function findRoleByName(name: string): Promise<RoleRow | null> {
  const role = await prisma.role.findUnique({ where: { name } });
  return role ? toRoleRow(role) : null;
}

export async function listRoles(params: {
  search?: string;
  limit: number;
  offset: number;
}): Promise<{ rows: RoleRow[]; total: number }> {
  const where = params.search
    ? {
        OR: [
          { name: { contains: params.search, mode: "insensitive" as const } },
          { description: { contains: params.search, mode: "insensitive" as const } },
        ],
      }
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
