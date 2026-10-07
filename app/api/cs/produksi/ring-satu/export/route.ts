import { moduleExportRoutes } from "@/lib/produksi/module-export-routes";

const routes = moduleExportRoutes("ring-satu");
export const GET = routes.GET;
export const runtime = "nodejs";
