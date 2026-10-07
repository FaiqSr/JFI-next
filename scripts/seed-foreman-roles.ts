/**
 * Narrow, idempotent seed: creates/updates ONLY the default roles, permissions,
 * and role→permission assignments. It never deletes anything and never touches
 * production data, users, kode_lhp, or mesin_alias tables.
 *
 * Run with: npx tsx scripts/seed-foreman-roles.ts
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { DEFAULT_ROLES } from "../lib/seed/roles.data";
import { DEFAULT_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } from "../lib/seed/permissions.data";

function env(key: string, fallback = ""): string {
  const value = process.env[key];
  return value === undefined || value === "" ? fallback : value;
}

function buildClient(): PrismaClient {
  const url = env("DATABASE_URL");
  if (!url) throw new Error("DATABASE_URL is required to seed the database.");
  return new PrismaClient({ adapter: new PrismaPg(url) });
}

async function main(): Promise<void> {
  const prisma = buildClient();
  try {
    // 1. Roles — upsert by name, never delete.
    for (const role of DEFAULT_ROLES) {
      await prisma.role.upsert({
        where: { name: role.name },
        update: { description: role.description },
        create: { name: role.name, description: role.description },
      });
    }
    console.log(`Roles upserted (${DEFAULT_ROLES.length}).`);

    // 2. Permissions — upsert by code, never delete.
    for (const permission of DEFAULT_PERMISSIONS) {
      await prisma.permission.upsert({
        where: { code: permission.code },
        update: { description: permission.description },
        create: { code: permission.code, description: permission.description },
      });
    }
    console.log(`Permissions upserted (${DEFAULT_PERMISSIONS.length}).`);

    // 3. Role → permission assignments — additive only (skipDuplicates).
    const roles = await prisma.role.findMany({ select: { id: true, name: true } });
    const permissions = await prisma.permission.findMany({ select: { id: true, code: true } });
    const roleIdByName = new Map(roles.map((r) => [r.name, r.id]));
    const permIdByCode = new Map(permissions.map((p) => [p.code, p.id]));

    const links: { roleId: number; permissionId: number }[] = [];
    for (const [roleName, codes] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      const roleId = roleIdByName.get(roleName);
      if (!roleId) continue;
      for (const code of codes) {
        const permissionId = permIdByCode.get(code);
        if (!permissionId) continue;
        links.push({ roleId, permissionId });
      }
    }
    if (links.length > 0) {
      await prisma.rolePermission.createMany({ data: links, skipDuplicates: true });
    }
    console.log(`Role-permission links ensured (${links.length}).`);

    // Summary of the foreman role + its area rules.
    const foreman = await prisma.role.findUnique({
      where: { name: "FOREMAN" },
      select: {
        name: true,
        rolePermissions: { select: { permission: { select: { code: true } } } },
      },
    });
    if (foreman) {
      const codes = foreman.rolePermissions.map((p) => p.permission.code).join(", ");
      console.log(`Foreman role:\n  - ${foreman.name}: [${codes}]`);
    } else {
      console.log("Foreman role not found.");
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
