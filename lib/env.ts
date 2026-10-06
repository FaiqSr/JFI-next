import { z } from "zod";

/**
 * Environment configuration, validated once with zod.
 * See spek/backend.md §3 for the full table of variables.
 */

const boolish = z
  .union([z.string(), z.boolean(), z.number()])
  .transform((v) => {
    if (typeof v === "boolean") return v;
    if (typeof v === "number") return v !== 0;
    const s = v.trim().toLowerCase();
    return s === "1" || s === "true" || s === "yes" || s === "on";
  });

const intish = (fallback: number) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === "") return fallback;
      const n = Number(v);
      return Number.isFinite(n) ? Math.trunc(n) : fallback;
    });

const str = (fallback = "") =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === "" ? fallback : v));

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  DB_HOST: str("127.0.0.1"),
  DB_PORT: intish(3306),
  DB_USER: z.string({ message: "DB_USER is required" }).min(1, "DB_USER is required"),
  DB_PASSWORD: z
    .string({ message: "DB_PASSWORD is required" })
    .min(0)
    .default(""),
  DB_NAME: str("jfi_db"),

  JWT_ACCESS_SECRET: z
    .string({ message: "JWT_ACCESS_SECRET is required" })
    .min(1, "JWT_ACCESS_SECRET is required"),
  JWT_REFRESH_SECRET: z
    .string({ message: "JWT_REFRESH_SECRET is required" })
    .min(1, "JWT_REFRESH_SECRET is required"),
  ACCESS_TOKEN_EXPIRES_IN: str("15m"),
  REFRESH_TOKEN_EXPIRES_IN: str("7d"),

  TRUST_PROXY: str("1"),
  TRUST_PROXY_HOPS: intish(1),

  RATE_LIMIT_WINDOW_MS: intish(900_000),
  RATE_LIMIT_MAX: intish(300),
  RATE_LIMIT_HEAVY_MAX: intish(30),
  RATE_LIMIT_DISABLED: boolish.optional().transform((v) => v ?? false),

  LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).default("info"),
  DISABLE_REQUEST_LOG: boolish.optional().transform((v) => v ?? false),
  API_LOG_BODIES: boolish.optional().transform((v) => v ?? false),
  LHP_SCAN_CAP: intish(20_000),

  SEED_ADMIN_USERNAME: str("admin"),
  SEED_ADMIN_PASSWORD: str("admin12345"),
  SEED_ADMIN_FULL_NAME: str("Administrator"),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

/**
 * Returns validated environment. Values are read from process.env at call time
 * (lazily) so that build-time evaluation without a database still succeeds.
 */
export function getEnv(): Env {
  if (cached) return cached;

  const parsed = envSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    DB_HOST: process.env.DB_HOST,
    DB_PORT: process.env.DB_PORT,
    DB_USER: process.env.DB_USER,
    DB_PASSWORD: process.env.DB_PASSWORD,
    DB_NAME: process.env.DB_NAME,
    JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET,
    JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
    ACCESS_TOKEN_EXPIRES_IN: process.env.ACCESS_TOKEN_EXPIRES_IN,
    REFRESH_TOKEN_EXPIRES_IN: process.env.REFRESH_TOKEN_EXPIRES_IN,
    TRUST_PROXY: process.env.TRUST_PROXY,
    TRUST_PROXY_HOPS: process.env.TRUST_PROXY_HOPS,
    RATE_LIMIT_WINDOW_MS: process.env.RATE_LIMIT_WINDOW_MS,
    RATE_LIMIT_MAX: process.env.RATE_LIMIT_MAX,
    RATE_LIMIT_HEAVY_MAX: process.env.RATE_LIMIT_HEAVY_MAX,
    RATE_LIMIT_DISABLED: process.env.RATE_LIMIT_DISABLED,
    LOG_LEVEL: process.env.LOG_LEVEL,
    DISABLE_REQUEST_LOG: process.env.DISABLE_REQUEST_LOG,
    API_LOG_BODIES: process.env.API_LOG_BODIES,
    LHP_SCAN_CAP: process.env.LHP_SCAN_CAP,
    SEED_ADMIN_USERNAME: process.env.SEED_ADMIN_USERNAME,
    SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD,
    SEED_ADMIN_FULL_NAME: process.env.SEED_ADMIN_FULL_NAME,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  cached = parsed.data;
  return cached;
}

/** True when the app is configured enough to talk to MySQL (used to skip migrate during build). */
export function hasDatabaseEnv(): boolean {
  return Boolean(process.env.DB_USER) && Boolean(process.env.JWT_ACCESS_SECRET);
}
