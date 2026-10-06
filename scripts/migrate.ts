/**
 * Standalone migration runner (optional — migrations also run automatically on
 * the first API request via `lib/bootstrap.ts`).
 *
 * Usage: npm run migrate
 * Reads configuration from `.env|.env.local` (see `.env.example`).
 */
import "./load-env";
import { runMigrations } from "../lib/migrate";
import { disconnectPrisma } from "../lib/prisma";

async function main() {
  console.log("Running JFI migrations...");
  await runMigrations();
  console.log("Done.");
  await disconnectPrisma();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exitCode = 1;
});
