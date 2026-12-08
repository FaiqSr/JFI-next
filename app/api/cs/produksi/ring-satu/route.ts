import { MODULES } from "@/lib/constants";
import { createModuleCollectionHandlers } from "@/lib/produksi/produksi.handlers";

/** POST & GET /api/cs/produksi/ring-satu */
export const { POST, GET } = createModuleCollectionHandlers(MODULES.ring1);

export const runtime = "nodejs";
