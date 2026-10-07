import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Prisma CLI configuration (Prisma 7).
 *
 * In v7 the datasource URL no longer lives in `schema.prisma`; it is supplied
 * here via `datasource.url`. The runtime PrismaClient uses the MariaDB driver
 * adapter (see lib/prisma.ts) instead.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Prisma CLI migrations need a direct Neon connection so the advisory lock
    // is held by one stable session rather than a transaction pooler.
    // Not using env() keeps `prisma generate` usable without DB credentials.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
