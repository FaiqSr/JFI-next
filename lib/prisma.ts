import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getEnv } from "./env";

function createClient(): PrismaClient {
  const env = getEnv();

  const adapter = new PrismaPg(env.DATABASE_URL);
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { __jfiPrisma?: PrismaClient };

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.__jfiPrisma) {
    globalForPrisma.__jfiPrisma = createClient();
  }
  return globalForPrisma.__jfiPrisma;
}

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
