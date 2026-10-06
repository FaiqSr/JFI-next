/**
 * Migration entry point (Prisma).
 *
 * Schema is owned by `prisma migrate` (baseline `prisma/migrations/0_init`).
 * At runtime we only apply pending migrations and then run the idempotent seeds,
 * so a fresh checkout boots the same way the old hand-written DDL did.
 *
 * Idempotent — safe to run on every boot.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { getPrisma } from "./prisma";
import { getEnv } from "./env";
import { logger } from "./logger";
import { runSeeds } from "../prisma/seed";

let migratePromise: Promise<void> | null = null;

/**
 * Applies pending Prisma migrations to the configured database.
 *
 * `migrate deploy` only runs already-committed migrations (never generates or
 * resets), which is the correct behaviour for an app that boots itself.
 */
function deployMigrations(): void {
  const prismaBin = path.join("node_modules", "prisma", "build", "index.js");
  execFileSync(process.execPath, [prismaBin, "migrate", "deploy"], {
    stdio: "pipe",
    env: process.env,
  });
}

async function doMigrate(): Promise<void> {
  const env = getEnv();
  logger.info(`Applying Prisma migrations to ${env.DB_NAME}...`);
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
