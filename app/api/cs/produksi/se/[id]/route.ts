import { MODULES } from "@/lib/constants";
import { createModuleItemHandlers } from "@/lib/produksi/produksi.handlers";

export const { PUT, DELETE } = createModuleItemHandlers(MODULES.se);

export const runtime = "nodejs";
