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
 * Applies pending Prisma migrations when the CLI is present *and runnable*.
 *
 * `migrate deploy` only runs already-committed migrations (never generates or
 * resets), which is the correct behaviour for an app that boots itself.
 *
 * On serverless (Vercel) the schema is migrated at deploy time by the
 * `vercel-build` script, so this is best-effort: the Prisma CLI's entry file
 * may be bundled by the file tracer without its siblings (e.g. `cli.js`),
 * which makes it crash. A failure here must never break the request path —
 * we log and continue, then still run the idempotent seeds.
 */
function deployMigrations(): void {
  const prismaBin = path.join(process.cwd(), "node_modules", "prisma", "build", "index.js");
  if (!existsSync(prismaBin)) {
    logger.warn("Prisma CLI not found in this runtime; skipping `migrate deploy`.");
    return;
  }
  try {
    execFileSync(process.execPath, [prismaBin, "migrate", "deploy"], {
      stdio: "pipe",
      env: process.env,
    });
  } catch (err) {
    logger.warn(
      "Prisma CLI present but not runnable in this runtime; skipping `migrate deploy` (schema is applied at deploy time).",
      err instanceof Error ? err.message : err,
    );
  }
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
