import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const url = readFileSync(".env.neon.local", "utf8").trim();
const prisma = new PrismaClient({ adapter: new PrismaPg(url) });

async function main() {
  const now = Date.now();
  const cutoff = new Date(now - 3 * 3600 * 1000);

  const apiMax = await prisma.tblApiLog.findFirst({ orderBy: { id: "desc" }, select: { id: true, createdAt: true, path: true, statusCode: true } });
  const errMax = await prisma.tblErrorLog.findFirst({ orderBy: { id: "desc" }, select: { id: true, createdAt: true, message: true } });
  console.log("now(UTC):", new Date(now).toISOString());
  console.log("api_log max:", JSON.stringify(apiMax));
  console.log("error_log max:", JSON.stringify(errMax));

  const recentApi = await prisma.tblApiLog.findMany({
    where: { createdAt: { gte: cutoff } },
    orderBy: { id: "desc" },
    take: 20,
    select: { id: true, method: true, path: true, statusCode: true, createdAt: true },
  });
  console.log(`\napi_log rows in last 3h: ${recentApi.length}`);
  for (const r of recentApi) console.log(`  id=${r.id} ${r.method} ${r.path} -> ${r.statusCode} at=${r.createdAt.toISOString()}`);

  const recentErr = await prisma.tblErrorLog.findMany({
    where: { createdAt: { gte: cutoff } },
    orderBy: { id: "desc" },
    take: 10,
    select: { id: true, route: true, code: true, message: true, createdAt: true },
  });
  console.log(`\nerror_log rows in last 3h: ${recentErr.length}`);
  for (const r of recentErr) console.log(`  id=${r.id} ${r.route} code=${r.code} at=${r.createdAt.toISOString()}\n    ${(r.message || "").slice(0, 300)}`);

  // Sanity: can we actually write?
  try {
    const probe = await prisma.tblApiLog.create({
      data: { method: "GET", path: "/__diag_probe", statusCode: 200, durationMs: 1, ip: "diag" },
      select: { id: true },
    });
    console.log("\nWRITE TEST: OK, id =", probe.id);
    await prisma.tblApiLog.delete({ where: { id: probe.id } });
    console.log("WRITE TEST: cleaned up");
  } catch (e: any) {
    console.log("\nWRITE TEST: FAILED ->", e?.message || e);
  }
}

main().catch((e) => { console.error("QUERY_FAILED:", e?.message || e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
