import { MODULES } from "@/lib/constants";
import { createModuleExportHandler } from "@/lib/produksi/produksi.handlers";

export const GET = createModuleExportHandler(MODULES.gnm);

export const runtime = "nodejs";
