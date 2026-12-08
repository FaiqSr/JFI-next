import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { getPrisma } from "./prisma";
import { runSeeds } from "../prisma/seed";

let migratePromise: Promise<void> | null = null;

function deployMigrations(): void {
  const prismaBin = path.join(process.cwd(), "node_modules", "prisma", "build", "index.js");
  if (!existsSync(prismaBin)) {
    console.warn("Prisma CLI not found in this runtime; skipping `migrate deploy`.");
    return;
  }
  try {
    execFileSync(process.execPath, [prismaBin, "migrate", "deploy"], {
      stdio: "pipe",
      env: process.env,
    });
  } catch (err) {
    console.warn(
      "Prisma CLI present but not runnable in this runtime; skipping `migrate deploy` (schema is applied at deploy time).",
      err instanceof Error ? err.message : err,
    );
  }
}

async function doMigrate(): Promise<void> {
  console.info("Applying Prisma migrations + seeds...");
  deployMigrations();
  await runSeeds(getPrisma());
  console.info("Migrations + seeds complete.");
}

export function runMigrations(): Promise<void> {
  if (!migratePromise) {
    migratePromise = doMigrate().catch((err) => {
      migratePromise = null;
      throw err;
    });
  }
  return migratePromise;
}
