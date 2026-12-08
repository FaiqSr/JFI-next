import { MODULES } from "@/lib/constants";
import { createModuleItemHandlers } from "@/lib/produksi/produksi.handlers";

/** PUT & DELETE /api/cs/produksi/ring-tiga/{id} (GET 405 by design) */
export const { PUT, DELETE } = createModuleItemHandlers(MODULES.ring3);

export const runtime = "nodejs";
