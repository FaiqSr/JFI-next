/**
 * One-off data migration: legacy MySQL `jfi_db` -> Neon Postgres.
 *
 * Usage: tsx scripts/migrate-mysql-to-postgres.mts
 *   MYSQL_SOURCE_URL=mysql://user:pass@host:port/jfi_db   (source)
 *   DATABASE_URL=postgresql://...                          (Neon target)
 *
 * Reads the source at session timezone `+00:00` with `dateStrings: true`, so
 * MySQL `TIMESTAMP` values come back as their true UTC wall clock (no driver
 * timezone conversion). Those are written to Postgres `timestamptz` as-is, so
 * the stored instants are exact.
 *
 * The app then renders dates/times in Asia/Jakarta (see lib/timezone.ts), which
 * reproduces the legacy wire values byte-for-byte.
 *
 * Idempotent-ish: it truncates the target tables first, so it can be re-run.
 * NEVER point it at a database whose data you want to keep.
 */
import "dotenv/config";
import m from "mariadb";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const MYSQL_URL = process.env.MYSQL_SOURCE_URL;
const PG_URL = process.env.DATABASE_URL;
if (!MYSQL_URL) throw new Error("MYSQL_SOURCE_URL is required.");
if (!PG_URL) throw new Error("DATABASE_URL is required.");

const prisma = new PrismaClient({ adapter: new PrismaPg(PG_URL) });

/** Target tables in FK-safe insert order (parents first). */
const TABLES: { table: string; delegate: string }[] = [
  { table: "roles", delegate: "role" },
  { table: "permissions", delegate: "permission" },
  { table: "users", delegate: "user" },
  { table: "role_permissions", delegate: "rolePermission" },
  { table: "user_permission_overrides", delegate: "userPermissionOverride" },
  { table: "cs_kode_lhp", delegate: "csKodeLhp" },
  { table: "cs_mesin_alias", delegate: "csMesinAlias" },
  { table: "tbl_ring_satu", delegate: "tblRingSatu" },
  { table: "tbl_ring_dua", delegate: "tblRingDua" },
  { table: "tbl_ring_tiga", delegate: "tblRingTiga" },
  { table: "tbl_djg", delegate: "tblDjg" },
  { table: "tbl_se", delegate: "tblSe" },
  { table: "tbl_gnm", delegate: "tblGnm" },
  { table: "tbl_api_logs", delegate: "tblApiLog" },
  { table: "tbl_error_logs", delegate: "tblErrorLog" },
  { table: "tbl_audit_logs", delegate: "tblAuditLog" },
];

/** snake_case column -> camelCase Prisma field (handles `type_1` -> `type1`). */
function toField(column: string): string {
  return column.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

/** MySQL `time` (HH:MM:SS) -> the epoch-anchored Date Prisma expects for @db.Time. */
function timeToDate(value: string): Date {
  return new Date(`1970-01-01T${value}Z`);
}

/** MySQL `timestamp`/`datetime` (true UTC wall clock) -> the exact instant. */
function timestampToDate(value: string): Date {
  return new Date(`${value.replace(" ", "T")}Z`);
}

interface ColumnMeta {
  name: string;
  dataType: string;
  columnType: string;
  isNullable: boolean;
}

function convert(meta: ColumnMeta, raw: unknown): unknown {
  if (raw === null || raw === undefined) return null;
  switch (meta.dataType) {
    case "timestamp":
    case "datetime":
      return timestampToDate(String(raw));
    case "time":
      return timeToDate(String(raw));
    case "json":
      // The driver may hand back a string or an already-parsed value.
      if (typeof raw === "object") return raw;
      return String(raw) === "" ? null : JSON.parse(String(raw));
    case "decimal":
    case "enum":
      return String(raw);
    case "tinyint":
      // tinyint(1) is boolean in the schema; other tinyints (shift) are smallint.
      return meta.columnType.startsWith("tinyint(1)") ? String(raw) === "1" : Number(raw);
    case "int":
    case "smallint":
    case "mediumint":
    case "bigint":
      return Number(raw);
    default:
      return String(raw);
  }
}

async function main() {
  const conn = await m.createConnection({
    // Parse the URL form `mysql://user:pass@host:port/db`.
    ...parseMysqlUrl(MYSQL_URL!),
    dateStrings: true,
    connectTimeout: 15_000,
    multipleStatements: false,
  });
  await conn.query("SET time_zone = '+00:00'");

  const schema = "jfi_db";
  let grandTotal = 0;

  for (const { table, delegate } of TABLES) {
    const cols = (await conn.query(
      `SELECT COLUMN_NAME name, DATA_TYPE dataType, COLUMN_TYPE columnType, IS_NULLABLE isNullable
       FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? ORDER BY ORDINAL_POSITION`,
      [schema, table],
    )) as { name: string; dataType: string; columnType: string; isNullable: string }[];

    const meta: ColumnMeta[] = cols.map((c) => ({
      name: c.name,
      dataType: c.dataType,
      columnType: c.columnType,
      isNullable: c.isNullable === "YES",
    }));

    const rows = (await conn.query(`SELECT * FROM \`${table}\``)) as Record<string, unknown>[];

    // Truncate target (CASCADE clears dependent rows; we insert parents first).
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE "${table}" RESTART IDENTITY CASCADE`);

    if (rows.length === 0) {
      console.log(`  ${table.padEnd(26)} 0 rows`);
      continue;
    }

    const data = rows.map((row) => {
      const obj: Record<string, unknown> = {};
      for (const m of meta) obj[toField(m.name)] = convert(m, row[m.name]);
      return obj;
    });

    // Chunked insert to keep statements bounded.
    const CHUNK = 500;
    const model = (prisma as unknown as Record<string, { createMany: (a: unknown) => Promise<{ count: number }> }>)[delegate];
    for (let i = 0; i < data.length; i += CHUNK) {
      await model.createMany({ data: data.slice(i, i + CHUNK) });
    }

    // Realign the serial sequence with the max explicit id (id-bearing tables).
    if (meta.some((m) => m.name === "id")) {
      await prisma.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"${table}"','id'), COALESCE((SELECT MAX(id) FROM "${table}"), 1), true)`,
      );
    }

    grandTotal += data.length;
    console.log(`  ${table.padEnd(26)} ${data.length} rows`);
  }

  await conn.end();
  console.log(`\nTotal rows migrated: ${grandTotal}`);
  await prisma.$disconnect();
}

/** Minimal MySQL URL parser (avoids an extra dependency). */
function parseMysqlUrl(url: string) {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: u.port ? Number(u.port) : 3306,
    user: decodeURIComponent(u.username) || undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
    database: u.pathname.replace(/^\//, "") || undefined,
  };
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
