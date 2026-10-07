/**
 * Idempotent seeds for the single `jfi_db` database (Prisma version).
 *
 * Order (see spek/backend.md §4.5): roles -> permissions -> role_permissions ->
 * admin user -> prune orphans -> kode_lhp -> mesin_alias.
 *
 * The kode/alias seeds are guarded by a plain row count per master area: an area
 * that already holds rows is never touched, so runtime admin edits survive.
 */
import "dotenv/config";
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "../lib/auth/password";
import { AREA_SLUGS, MODULE_CODES, SEED_CHUNK_SIZE, type ModuleCode } from "../lib/constants";
import { DEFAULT_ROLES } from "../lib/seed/roles.data";
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  ORPHANED_PERMISSION_CODES,
} from "../lib/seed/permissions.data";
import { MESIN_ALIAS_SEED } from "../lib/seed/mesin-alias.data";
import { KODE_LHP_SEED } from "../lib/seed/kode-lhp.data";

/** Master areas that receive seeded KODE / alias rows. */
const MASTER_AREAS = ["RING_1", "RING_2", "RING_3", "SE"] as const;

function env(key: string, fallback = ""): string {
  const value = process.env[key];
  return value === undefined || value === "" ? fallback : value;
}

function buildClient(): PrismaClient {
  const url = env("DATABASE_URL");
  if (!url) throw new Error("DATABASE_URL is required to seed the database.");
  return new PrismaClient({ adapter: new PrismaPg(url) });
}

/* ─────────────────────────────── roles/permissions ─────────────────────────────── */

async function seedRoles(prisma: PrismaClient): Promise<void> {
  for (const role of DEFAULT_ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: { name: role.name, description: role.description },
    });
  }
}

async function seedPermissions(prisma: PrismaClient): Promise<void> {
  for (const permission of DEFAULT_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: permission.code },
      update: {},
      create: { code: permission.code, description: permission.description },
    });
  }
}

async function seedRolePermissions(prisma: PrismaClient): Promise<void> {
  const roles = await prisma.role.findMany({ select: { id: true, name: true } });
  const permissions = await prisma.permission.findMany({ select: { id: true, code: true } });

  const roleIdByName = new Map(roles.map((r) => [r.name, r.id]));
  const permIdByCode = new Map(permissions.map((p) => [p.code, p.id]));

  const data: { roleId: number; permissionId: number }[] = [];
  for (const [roleName, codes] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    const roleId = roleIdByName.get(roleName);
    if (!roleId) continue;
    for (const code of codes) {
      const permissionId = permIdByCode.get(code);
      if (!permissionId) continue;
      data.push({ roleId, permissionId });
    }
  }
  if (data.length === 0) return;
  await prisma.rolePermission.createMany({ data, skipDuplicates: true });
}

/** Removes explicitly-orphaned permission codes (cascade cleans junctions). */
async function pruneOrphanPermissions(prisma: PrismaClient): Promise<void> {
  if (ORPHANED_PERMISSION_CODES.length === 0) return;
  await prisma.permission.deleteMany({ where: { code: { in: ORPHANED_PERMISSION_CODES } } });
}

/** Deletes roles outside the defaults, but only when they have no users. */
async function pruneOrphanRoles(prisma: PrismaClient): Promise<void> {
  const keep = DEFAULT_ROLES.map((r) => r.name);
  const roles = await prisma.role.findMany({
    select: { id: true, name: true, _count: { select: { users: true } } },
  });
  for (const role of roles) {
    if (keep.includes(role.name)) continue;
    if (role._count.users > 0) {
      console.warn(
        `pruneOrphanRoles: role "${role.name}" is still assigned to ${role._count.users} user(s); skipping deletion.`,
      );
      continue;
    }
    await prisma.role.deleteMany({ where: { id: role.id } });
  }
}

/**
 * Consolidates the legacy `FOREMAN_<AREA>` roles into the single `FOREMAN` role.
 *
 * Each migrated user receives `production:<area>:<action>` rules (access + CRUD +
 * manage) as ALLOW overrides for every area their old role covered, so area
 * access is preserved. Idempotent: users already on FOREMAN are left untouched.
 */
const LEGACY_FOREMAN_ROLE_TO_AREA: Record<string, ModuleCode> = {
  FOREMAN_RING_1: "RING_1",
  FOREMAN_RING_2: "RING_2",
  FOREMAN_RING_3: "RING_3",
  FOREMAN_SE: "SE",
  FOREMAN_DJG: "DJG",
  FOREMAN_GNM: "GNM",
};

async function migrateForemanRoles(prisma: PrismaClient): Promise<void> {
  const foremanRole = await prisma.role.findUnique({ where: { name: "FOREMAN" } });
  if (!foremanRole) return;

  const legacyNames = Object.keys(LEGACY_FOREMAN_ROLE_TO_AREA);
  const legacyRoles = await prisma.role.findMany({
    where: { name: { in: legacyNames } },
    select: { id: true, name: true },
  });
  if (legacyRoles.length === 0) return;

  const permissions = await prisma.permission.findMany({
    where: { code: { in: allAreaPermissionCodes() } },
    select: { id: true, code: true },
  });
  const permIdByCode = new Map(permissions.map((p) => [p.code, p.id]));

  const roleIdToArea = new Map(legacyRoles.map((r) => [r.id, LEGACY_FOREMAN_ROLE_TO_AREA[r.name]]));

  const users = await prisma.user.findMany({
    where: { roleId: { in: legacyRoles.map((r) => r.id) } },
    select: { id: true, roleId: true },
  });

  let migrated = 0;
  for (const user of users) {
    const area = roleIdToArea.get(user.roleId);
    if (!area) continue;
    const rules = allAreaPermissionCodesForArea(area);
    const overrides = rules
      .map((code) => permIdByCode.get(code))
      .filter((id): id is number => id !== undefined)
      .map((permissionId) => ({ userId: user.id, permissionId, effect: "ALLOW" as const }));
    if (overrides.length > 0) {
      await prisma.userPermissionOverride.createMany({ data: overrides, skipDuplicates: true });
    }
    await prisma.user.update({ where: { id: user.id }, data: { roleId: foremanRole.id } });
    migrated += 1;
  }
  if (migrated > 0) {
    console.log(`Consolidated ${migrated} foreman user(s) into the FOREMAN role.`);
  }
}

function allAreaPermissionCodesForArea(area: ModuleCode): string[] {
  return (["access", "read", "create", "update", "delete", "manage"] as const).map(
    (action) => `production:${AREA_SLUGS[area]}:${action}`,
  );
}

function allAreaPermissionCodes(): string[] {
  return MODULE_CODES.flatMap((area) => allAreaPermissionCodesForArea(area));
}

/** Creates the default ADMIN user when absent. */
async function seedAdmin(prisma: PrismaClient): Promise<void> {
  const username = env("SEED_ADMIN_USERNAME", "admin");
  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) return;

  const adminRole = await prisma.role.findUnique({ where: { name: "ADMIN" } });
  if (!adminRole) {
    console.warn("seedAdmin: ADMIN role missing; cannot seed default admin.");
    return;
  }

  const passwordHash = await hashPassword(env("SEED_ADMIN_PASSWORD", "admin12345"));
  await prisma.user.create({
    data: {
      username,
      password: passwordHash,
      fullName: env("SEED_ADMIN_FULL_NAME", "Administrator"),
      roleId: adminRole.id,
      isActive: true,
    },
  });
  console.warn(
    `Default admin user "${username}" created with the default password. Change it immediately.`,
  );
}

/* ─────────────────────────────── kode_lhp seed ─────────────────────────────── */

/**
 * Seeds the master KODE catalogue.
 *
 * There is no seed marker any more: the guard is a plain row count across the
 * four master areas. If any KODE row already exists the seed is skipped
 * entirely, so runtime admin edits are never overwritten.
 */
export async function seedKodeLhp(prisma: PrismaClient): Promise<void> {
  const existing = await prisma.csKodeLhp.count({
    where: { area: { in: [...MASTER_AREAS] } },
  });
  if (existing > 0) return;

  for (let offset = 0; offset < KODE_LHP_SEED.length; offset += SEED_CHUNK_SIZE) {
    const chunk = KODE_LHP_SEED.slice(offset, offset + SEED_CHUNK_SIZE);
    const data: Prisma.CsKodeLhpCreateManyInput[] = chunk.map((row) => ({
      area: row.area,
      kode: row.kode,
      sizeNorm: row.sizeNorm,
      proses: row.proses,
      namaMc: row.namaMc,
      size: row.size,
      className: row.className,
      st: row.st,
    }));
    await prisma.csKodeLhp.createMany({ data, skipDuplicates: true });
  }

  console.log(`cs_kode_lhp seeded (${KODE_LHP_SEED.length} rows).`);
}

/**
 * Seeds the Job Desc machine aliases. Same COUNT guard as `seedKodeLhp`: an area
 * that already holds aliases is never touched.
 */
export async function seedMesinAlias(prisma: PrismaClient): Promise<void> {
  const existing = await prisma.csMesinAlias.count({
    where: { area: { in: [...MASTER_AREAS] } },
  });
  if (existing > 0) return;

  for (let offset = 0; offset < MESIN_ALIAS_SEED.length; offset += SEED_CHUNK_SIZE) {
    const chunk = MESIN_ALIAS_SEED.slice(offset, offset + SEED_CHUNK_SIZE);
    const data: Prisma.CsMesinAliasCreateManyInput[] = chunk.map((row) => ({
      area: row.area,
      jobdescNorm: row.jobdescNorm,
      namaMc: row.namaMc,
    }));
    await prisma.csMesinAlias.createMany({ data, skipDuplicates: true });
  }

  console.log(`cs_mesin_alias seeded (${MESIN_ALIAS_SEED.length} rows).`);
}

/* ─────────────────────────────── orchestrator ─────────────────────────────── */

export async function runSeeds(prisma: PrismaClient): Promise<void> {
  await seedRoles(prisma);
  await seedPermissions(prisma);
  await seedRolePermissions(prisma);
  await migrateForemanRoles(prisma);
  await seedAdmin(prisma);
  await pruneOrphanPermissions(prisma);
  await pruneOrphanRoles(prisma);
  await seedKodeLhp(prisma);
  await seedMesinAlias(prisma);
}

async function main(): Promise<void> {
  const prisma = buildClient();
  try {
    await runSeeds(prisma);
    console.log("Seeds complete.");
  } finally {
    await prisma.$disconnect();
  }
}

// Only run when executed directly (`prisma db seed`), not when imported.
const isDirectRun = process.argv[1]?.includes("seed");
if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
