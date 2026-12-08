import { MODULES } from "@/lib/constants";
import { createModuleItemHandlers } from "@/lib/produksi/produksi.handlers";

/** PUT & DELETE /api/cs/produksi/se/{id} (GET 405 by design) */
export const { PUT, DELETE } = createModuleItemHandlers(MODULES.se);

export const runtime = "nodejs";
