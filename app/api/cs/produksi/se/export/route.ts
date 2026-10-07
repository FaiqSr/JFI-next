import { moduleExportRoutes } from "@/lib/produksi/module-export-routes";

const routes = moduleExportRoutes("se");
export const GET = routes.GET;
export const runtime = "nodejs";
