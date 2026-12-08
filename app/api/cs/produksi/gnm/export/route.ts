import { MODULES } from "@/lib/constants";
import { createModuleExportHandler } from "@/lib/produksi/produksi.handlers";

/** GET /api/cs/produksi/gnm/export */
export const GET = createModuleExportHandler(MODULES.gnm);

export const runtime = "nodejs";
