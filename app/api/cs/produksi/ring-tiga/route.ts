import { MODULES } from "@/lib/constants";
import { createModuleCollectionHandlers } from "@/lib/produksi/produksi.handlers";

/** POST & GET /api/cs/produksi/ring-tiga */
export const { POST, GET } = createModuleCollectionHandlers(MODULES.ring3);

export const runtime = "nodejs";
