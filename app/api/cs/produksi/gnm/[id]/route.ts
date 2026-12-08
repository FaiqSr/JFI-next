import { MODULES } from "@/lib/constants";
import { createModuleItemHandlers } from "@/lib/produksi/produksi.handlers";

export const { PUT, DELETE } = createModuleItemHandlers(MODULES.gnm);

export const runtime = "nodejs";
