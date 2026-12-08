import { MODULES } from "@/lib/constants";
import { createModuleCollectionHandlers } from "@/lib/produksi/produksi.handlers";

/** POST & GET /api/cs/produksi/se */
export const { POST, GET } = createModuleCollectionHandlers(MODULES.se);

export const runtime = "nodejs";
