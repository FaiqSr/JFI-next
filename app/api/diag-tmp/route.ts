import { NextResponse } from "next/server";
import { existsSync } from "node:fs";
import path from "node:path";

/** TEMPORARY diagnostic route — remove after debugging. */
export const dynamic = "force-dynamic";

export async function GET() {
  const out: Record<string, unknown> = {
    cwd: process.cwd(),
    node: process.version,
    env: {
      hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
      databaseUrlHost: (() => {
        try {
          return new URL(process.env.DATABASE_URL ?? "").host;
        } catch {
          return null;
        }
      })(),
      hasJwtAccess: Boolean(process.env.JWT_ACCESS_SECRET),
      vercelEnv: process.env.VERCEL_ENV ?? null,
    },
    prismaCliExists: existsSync(
      path.join(process.cwd(), "node_modules", "prisma", "build", "index.js"),
    ),
  };

  // 1) env validation
  try {
    const { getEnv } = await import("@/lib/env");
    const env = getEnv();
    out.envOk = true;
    out.databaseUrlLen = env.DATABASE_URL.length;
  } catch (e) {
    out.envOk = false;
    out.envError = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  }

  // 2) raw Prisma connection
  try {
    const { getPrisma } = await import("@/lib/prisma");
    const prisma = getPrisma();
    const rows = await prisma.$queryRaw<Array<{ one: number }>>`SELECT 1 as one`;
    out.dbOk = true;
    out.dbRows = rows;
  } catch (e) {
    out.dbOk = false;
    out.dbError = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  }

  // 3) full bootstrap (migrate + seeds)
  try {
    const { runMigrations } = await import("@/lib/migrate");
    await runMigrations();
    out.bootstrapOk = true;
  } catch (e) {
    out.bootstrapOk = false;
    out.bootstrapError = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    out.bootstrapStack = e instanceof Error ? (e.stack ?? "").split("\n").slice(0, 8).join("\n") : null;
  }

  return NextResponse.json(out, { status: 200 });
}
