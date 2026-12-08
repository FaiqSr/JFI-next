import { MODULES } from "@/lib/constants";
import { createModuleItemHandlers } from "@/lib/produksi/produksi.handlers";

/** PUT & DELETE /api/cs/produksi/djg/{id} (GET 405 by design) */
export const { PUT, DELETE } = createModuleItemHandlers(MODULES.djg);

export const runtime = "nodejs";
