import { MODULES } from "@/lib/constants";
import { createModuleItemHandlers } from "@/lib/produksi/produksi.handlers";

/** PUT & DELETE /api/cs/produksi/gnm/{id} (GET 405 by design) */
export const { PUT, DELETE } = createModuleItemHandlers(MODULES.gnm);

export const runtime = "nodejs";
