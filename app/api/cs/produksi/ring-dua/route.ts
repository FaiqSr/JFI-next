import { MODULES } from "@/lib/constants";
import { createModuleCollectionHandlers } from "@/lib/produksi/produksi.handlers";

export const { POST, GET } = createModuleCollectionHandlers(MODULES.ring2);

export const runtime = "nodejs";
