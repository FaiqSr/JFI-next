import { MODULES } from "@/lib/constants";
import { createModuleCollectionHandlers } from "@/lib/produksi/produksi.handlers";

/** POST & GET /api/cs/produksi/gnm */
export const { POST, GET } = createModuleCollectionHandlers(MODULES.gnm);

export const runtime = "nodejs";
