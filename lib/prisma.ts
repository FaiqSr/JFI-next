/**
 * Prisma client singleton backed by the MariaDB driver adapter.
 *
 * Prisma 7 removed the Rust query engine; the client talks to MySQL through
 * `@prisma/adapter-mariadb`. The adapter is built from the same `DB_*` env
 * values the rest of the app uses (so `DATABASE_URL` is not required at
 * runtime — only the Prisma CLI reads it, via prisma.config.ts).
 *
 * The instance is cached on `globalThis` so Next.js hot-reload does not open a
 * new pool on every edit.
 */
import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { getEnv } from "./env";

function createClient(): PrismaClient {
  const env = getEnv();
  const adapter = new PrismaMariaDb({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    // An empty string makes the driver authenticate with a password; `undefined`
    // correctly connects to a passwordless account (same fix as the old mysql2 pool).
    password: env.DB_PASSWORD === "" ? undefined : env.DB_PASSWORD,
    database: env.DB_NAME,
    connectionLimit: 10,
    // The MariaDB driver wants `collation`, not `charset`, when given a collation name.
    collation: "utf8mb4_unicode_ci",
  });

  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { __jfiPrisma?: PrismaClient };

/**
 * Lazily creates the client. Nothing connects until the first query, so build
 * time (no DB env) stays safe — mirrors the old lazy mysql2 pool.
 */
export function getPrisma(): PrismaClient {
  if (!globalForPrisma.__jfiPrisma) {
    globalForPrisma.__jfiPrisma = createClient();
  }
  return globalForPrisma.__jfiPrisma;
}

/** Convenience proxy so call sites can `import { prisma }` directly. */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    return Reflect.get(getPrisma(), prop, receiver);
  },
});

export async function checkPrismaConnection(): Promise<void> {
  await getPrisma().$queryRaw`SELECT 1`;
}

export async function disconnectPrisma(): Promise<void> {
  if (globalForPrisma.__jfiPrisma) {
    await globalForPrisma.__jfiPrisma.$disconnect();
    globalForPrisma.__jfiPrisma = undefined;
  }
}
