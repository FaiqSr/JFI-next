/**
 * Idempotent seeds for the single `jfi_db` database (Prisma version).
 *
 * Order (see spek/backend.md §4.5): roles -> permissions -> role_permissions ->
 * admin user -> prune orphans -> kode_lhp -> mesin_alias.
 *
 * The kode/alias seeds are content-digest-guarded: they only replace the curated
 * rows when the seed content actually changed, so runtime admin edits survive.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { hashPassword } from "../lib/auth/password";
import { SEED_CHUNK_SIZE } from "../lib/constants";
import { DEFAULT_ROLES } from "../lib/seed/roles.data";
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  ORPHANED_PERMISSION_CODES,
} from "../lib/seed/permissions.data";
import { MESIN_ALIAS_SEED } from "../lib/seed/mesin-alias.data";
import { KODE_LHP_SEED } from "../lib/seed/kode-lhp.data";

const SEED_META_AREA = "__SEED__";
/**
 * Distinct marker area for the mesin-alias seed. It shares the `cs_kode_lhp`
 * marker table, so it must fit `area VARCHAR(10)` and differ from SEED_META_AREA.
 */
const ALIAS_META_AREA = "__SEED_AL_";

function env(key: string, fallback = ""): string {
  const value = process.env[key];
  return value === undefined || value === "" ? fallback : value;
}

function buildClient(): PrismaClient {
  const adapter = new PrismaMariaDb({
    host: env("DB_HOST", "127.0.0.1"),
    port: Number(env("DB_PORT", "3306")),
    user: env("DB_USER"),
    password: env("DB_PASSWORD") === "" ? undefined : env("DB_PASSWORD"),
    database: env("DB_NAME", "jfi_db"),
    connectionLimit: 5,
    collation: "utf8mb4_unicode_ci",
  });
  return new PrismaClient({ adapter });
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

/** sha256 digest of the seed rows (columns + order + `st ?? ""`), truncated to 40 chars. */
function kodeDigest(): string {
  const hash = createHash("sha256");
  for (const row of KODE_LHP_SEED) {
    hash.update(
      [row.area, row.kode, row.sizeNorm, row.proses, row.namaMc, row.size, row.className ?? "", row.st ?? ""].join(
        "\u0000",
      ),
    );
  }
  return hash.digest("hex").slice(0, 40);
}

/** sha256 digest of the alias rows (area, jobdescNorm, namaMc, confirmed). */
function aliasDigest(): string {
  const hash = createHash("sha256");
  for (const row of MESIN_ALIAS_SEED) {
    hash.update([row.area, row.jobdescNorm, row.namaMc, row.isConfirmed ? 1 : 0].join("\u0000"));
  }
  return hash.digest("hex").slice(0, 40);
}

/** True when the marker row for `area`/`kode` is absent (i.e. content not seeded yet). */
async function seedMarkerMissing(prisma: PrismaClient, area: string, digest: string): Promise<boolean> {
  const n = await prisma.csKodeLhp.count({
    where: { source: "seed_meta", area, kode: digest },
  });
  return n === 0;
}

export async function seedKodeLhp(prisma: PrismaClient): Promise<void> {
  const digest = kodeDigest();
  if (!(await seedMarkerMissing(prisma, SEED_META_AREA, digest))) return;

  await prisma.$transaction(async (tx) => {
    // Full replacement of the *imported* catalogue for the four master areas, so
    // rows from a previous seed whose composite key no longer exists do not linger.
    // Manual rows (`source = 'manual'`) and the seed_meta marker are never touched.
    await tx.csKodeLhp.deleteMany({
      where: { source: "import", area: { in: ["RING_1", "RING_2", "RING_3", "SE"] } },
    });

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
        source: "import",
        isActive: true,
      }));
      await tx.csKodeLhp.createMany({ data, skipDuplicates: true });
    }

    await tx.csKodeLhp.deleteMany({ where: { source: "seed_meta" } });
    await tx.csKodeLhp.create({
      data: {
        area: SEED_META_AREA,
        kode: digest,
        sizeNorm: "",
        proses: "",
        namaMc: "SEED_META",
        size: "",
        className: null,
        st: null,
        source: "seed_meta",
        isActive: false,
      },
    });
  });

  console.log(`cs_kode_lhp seeded (${KODE_LHP_SEED.length} rows).`);
}

export async function seedMesinAlias(prisma: PrismaClient): Promise<void> {
  // Seeding is content-guarded, NOT unconditional: an unguarded DELETE would wipe
  // runtime admin edits on every run.
  const digest = aliasDigest();
  if (!(await seedMarkerMissing(prisma, ALIAS_META_AREA, digest))) return;

  await prisma.$transaction(async (tx) => {
    await tx.csMesinAlias.deleteMany({
      where: { area: { in: ["RING_1", "RING_2", "RING_3", "SE"] } },
    });

    for (let offset = 0; offset < MESIN_ALIAS_SEED.length; offset += SEED_CHUNK_SIZE) {
      const chunk = MESIN_ALIAS_SEED.slice(offset, offset + SEED_CHUNK_SIZE);
      const data: Prisma.CsMesinAliasCreateManyInput[] = chunk.map((row) => ({
        area: row.area,
        jobdescNorm: row.jobdescNorm,
        namaMc: row.namaMc,
        isConfirmed: row.isConfirmed,
      }));
      await tx.csMesinAlias.createMany({ data, skipDuplicates: true });
    }

    await tx.csKodeLhp.deleteMany({
      where: { source: "seed_meta", area: ALIAS_META_AREA },
    });
    await tx.csKodeLhp.create({
      data: {
        area: ALIAS_META_AREA,
        kode: digest,
        sizeNorm: "",
        proses: "",
        namaMc: "SEED_META",
        size: "",
        className: null,
        st: null,
        source: "seed_meta",
        isActive: false,
      },
    });
  });

  console.log(`cs_mesin_alias seeded (${MESIN_ALIAS_SEED.length} rows).`);
}

/* ─────────────────────────────── orchestrator ─────────────────────────────── */

export async function runSeeds(prisma: PrismaClient): Promise<void> {
  await seedRoles(prisma);
  await seedPermissions(prisma);
  await seedRolePermissions(prisma);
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
