import { MODULES } from "@/lib/constants";
import { createModuleExportHandler } from "@/lib/produksi/produksi.handlers";

/** GET /api/cs/produksi/djg/export */
export const GET = createModuleExportHandler(MODULES.djg);

export const runtime = "nodejs";
