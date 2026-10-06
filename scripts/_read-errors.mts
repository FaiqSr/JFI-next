import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const url = readFileSync(".env.neon.local", "utf8").trim();
const prisma = new PrismaClient({ adapter: new PrismaPg(url) });

async function main() {
  const errs = await prisma.tblErrorLog.findMany({
    orderBy: { id: "desc" },
    take: 8,
    select: { id: true, message: true, stack: true, code: true, route: true, method: true, createdAt: true },
  });
  console.log("=== last error logs ===");
  for (const e of errs) {
    console.log(`--- id=${e.id} ${e.method} ${e.route} code=${e.code} at=${e.createdAt?.toISOString?.() ?? e.createdAt}`);
    console.log("message:", (e.message || "").slice(0, 400));
    if (e.stack) console.log("stack:", e.stack.split("\n").slice(0, 6).join("\n"));
  }

  const api = await prisma.tblApiLog.findMany({
    orderBy: { id: "desc" },
    take: 10,
    select: { id: true, method: true, path: true, statusCode: true, createdAt: true },
  });
  console.log("\n=== last api logs ===");
  for (const a of api) console.log(`id=${a.id} ${a.method} ${a.path} -> ${a.statusCode} at=${a.createdAt?.toISOString?.() ?? a.createdAt}`);
}

main().catch((e) => { console.error("QUERY_FAILED:", e?.message || e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
