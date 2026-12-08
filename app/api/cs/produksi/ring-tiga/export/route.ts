import { MODULES } from "@/lib/constants";
import { createModuleExportHandler } from "@/lib/produksi/produksi.handlers";

export const GET = createModuleExportHandler(MODULES.ring3);

export const runtime = "nodejs";
