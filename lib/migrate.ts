/**
 * Migration entry point (Prisma).
 *
 * Schema is owned by `prisma migrate` (baseline `prisma/migrations/0_init`).
 * At runtime we apply pending migrations when the Prisma CLI is available and
 * then run the idempotent seeds, so a fresh checkout boots the same way the old
 * hand-written DDL did.
 *
 * On serverless (Vercel) the Prisma CLI is not part of the runtime bundle, so
 * the schema step is skipped there — migrations are applied at deploy time
 * instead. Seeds still run because they are idempotent and pure Prisma Client.
 *
 * Idempotent — safe to run on every boot.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { getPrisma } from "./prisma";
import { logger } from "./logger";
import { runSeeds } from "../prisma/seed";

let migratePromise: Promise<void> | null = null;

/**
 * Applies pending Prisma migrations when the CLI is present.
 *
 * `migrate deploy` only runs already-committed migrations (never generates or
 * resets), which is the correct behaviour for an app that boots itself. When the
 * CLI is absent (serverless runtime) this is a no-op: the schema is expected to
 * have been migrated during deploy.
 */
function deployMigrations(): void {
  const prismaBin = path.join(process.cwd(), "node_modules", "prisma", "build", "index.js");
  if (!existsSync(prismaBin)) {
    logger.warn("Prisma CLI not found in this runtime; skipping `migrate deploy`.");
    return;
  }
  execFileSync(process.execPath, [prismaBin, "migrate", "deploy"], {
    stdio: "pipe",
    env: process.env,
  });
}

async function doMigrate(): Promise<void> {
  logger.info("Applying Prisma migrations + seeds...");
  deployMigrations();
  await runSeeds(getPrisma());
  logger.info("Migrations + seeds complete.");
}

/**
 * Runs migrations exactly once per process. Concurrent callers share the same promise.
 */
export function runMigrations(): Promise<void> {
  if (!migratePromise) {
    migratePromise = doMigrate().catch((err) => {
      migratePromise = null;
      throw err;
    });
  }
  return migratePromise;
}
