import { MODULES } from "@/lib/constants";
import { createModuleCollectionHandlers } from "@/lib/produksi/produksi.handlers";

export const { POST, GET } = createModuleCollectionHandlers(MODULES.gnm);

export const runtime = "nodejs";
