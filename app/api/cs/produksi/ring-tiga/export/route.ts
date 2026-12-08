import { MODULES } from "@/lib/constants";
import { createModuleExportHandler } from "@/lib/produksi/produksi.handlers";

/** GET /api/cs/produksi/ring-tiga/export */
export const GET = createModuleExportHandler(MODULES.ring3);

export const runtime = "nodejs";
