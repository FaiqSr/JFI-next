import { MODULES } from "@/lib/constants";
import { createModuleItemHandlers } from "@/lib/produksi/produksi.handlers";

export const { PUT, DELETE } = createModuleItemHandlers(MODULES.ring2);

export const runtime = "nodejs";
