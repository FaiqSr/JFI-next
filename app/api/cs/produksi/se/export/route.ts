import { MODULES } from "@/lib/constants";
import { createModuleExportHandler } from "@/lib/produksi/produksi.handlers";

/** GET /api/cs/produksi/se/export */
export const GET = createModuleExportHandler(MODULES.se);

export const runtime = "nodejs";
