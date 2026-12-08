import { MODULES } from "@/lib/constants";
import { createModuleExportHandler } from "@/lib/produksi/produksi.handlers";

/** GET /api/cs/produksi/ring-dua/export */
export const GET = createModuleExportHandler(MODULES.ring2);

export const runtime = "nodejs";
