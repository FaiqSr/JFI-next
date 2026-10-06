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
    // Not using env() so that `prisma generate` (which needs no DB) still works
    // in CI/build environments where DATABASE_URL may be absent.
    url: process.env.DATABASE_URL ?? "",
  },
});
