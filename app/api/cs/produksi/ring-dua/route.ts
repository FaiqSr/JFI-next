import { MODULES } from "@/lib/constants";
import { createModuleCollectionHandlers } from "@/lib/produksi/produksi.handlers";

/** POST & GET /api/cs/produksi/ring-dua */
export const { POST, GET } = createModuleCollectionHandlers(MODULES.ring2);

export const runtime = "nodejs";
