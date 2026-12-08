import { MODULES } from "@/lib/constants";
import { createModuleExportHandler } from "@/lib/produksi/produksi.handlers";

/** GET /api/cs/produksi/ring-satu/export */
export const GET = createModuleExportHandler(MODULES.ring1);

export const runtime = "nodejs";
