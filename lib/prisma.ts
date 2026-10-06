/**
 * Prisma client singleton backed by the Postgres driver adapter (Neon).
 *
 * Prisma 7 removed the Rust query engine; the client talks to Postgres through
 * `@prisma/adapter-pg`. The adapter is built from `DATABASE_URL`, the same value
 * the Prisma CLI reads via prisma.config.ts.
 *
 * The instance is cached on `globalThis` so Next.js hot-reload does not open a
 * new pool on every edit.
 */
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getEnv } from "./env";

function createClient(): PrismaClient {
  const env = getEnv();
  // `PrismaPg` accepts a connection string directly and manages the pool.
  // Neon's pooled endpoint (…-pooler…) is safe for serverless.
  const adapter = new PrismaPg(env.DATABASE_URL);
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { __jfiPrisma?: PrismaClient };

/**
 * Lazily creates the client. Nothing connects until the first query, so build
 * time (no DB env) stays safe — mirrors the old lazy connection pool.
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
