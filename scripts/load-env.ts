/**
 * Minimal `.env` loader for standalone Node scripts (no dependency).
 *
 * Next.js loads `.env` automatically, but scripts run via `tsx` do not — so
 * `npm run migrate` and the verification scripts call this first.
 *
 * Existing `process.env` values win (so real environment variables still take
 * precedence over the file, matching Next.js behaviour).
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

let loaded = false;

export function loadEnv(files: string[] = [".env.local", ".env"]): void {
  if (loaded) return;
  loaded = true;

  for (const file of files) {
    const path = resolve(process.cwd(), file);
    if (!existsSync(path)) continue;

    const content = readFileSync(path, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;

      const eq = line.indexOf("=");
      if (eq <= 0) continue;

      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();

      // Strip a single layer of matching quotes.
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      // Do not overwrite variables already present in the real environment.
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }
}

/** Runs `loadEnv()` before importing modules that read env at call time. */
loadEnv();
