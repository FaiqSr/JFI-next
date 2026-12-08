import { MODULES } from "@/lib/constants";
import { createModuleCollectionHandlers } from "@/lib/produksi/produksi.handlers";

/** POST & GET /api/cs/produksi/djg */
export const { POST, GET } = createModuleCollectionHandlers(MODULES.djg);

export const runtime = "nodejs";
