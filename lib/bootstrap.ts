import { runMigrations } from "./migrate";
import { hasDatabaseEnv } from "./env";

let bootPromise: Promise<void> | null = null;

export function ensureBootstrapped(): Promise<void> {
  if (!hasDatabaseEnv()) {
    return Promise.resolve();
  }
  if (!bootPromise) {
    bootPromise = runMigrations().catch((err) => {
      bootPromise = null;
      console.error("Bootstrap failed:", err);
      throw err;
    });
  }
  return bootPromise;
}
