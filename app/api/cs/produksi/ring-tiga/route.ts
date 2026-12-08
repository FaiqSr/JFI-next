import { MODULES } from "@/lib/constants";
import { createModuleCollectionHandlers } from "@/lib/produksi/produksi.handlers";

export const { POST, GET } = createModuleCollectionHandlers(MODULES.ring3);

export const runtime = "nodejs";
