/**
 * Lazy boot sequence. Next.js has no single "listen" hook, so migrations are
 * triggered on the first API request (and reused thereafter via a shared promise).
 * Build-time evaluation (no DB env) is skipped so `next build` still succeeds.
 */
import { runMigrations } from "./migrate";
import { hasDatabaseEnv } from "./env";
import { logger } from "./logger";

let bootPromise: Promise<void> | null = null;

export function ensureBootstrapped(): Promise<void> {
  if (!hasDatabaseEnv()) {
    return Promise.resolve();
  }
  if (!bootPromise) {
    bootPromise = runMigrations().catch((err) => {
      bootPromise = null;
      logger.error("Bootstrap failed:", err);
      throw err;
    });
  }
  return bootPromise;
}
