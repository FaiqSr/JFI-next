import { MODULES } from "@/lib/constants";
import { createModuleExportHandler } from "@/lib/produksi/produksi.handlers";

export const GET = createModuleExportHandler(MODULES.djg);

export const runtime = "nodejs";
