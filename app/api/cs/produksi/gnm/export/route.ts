import { moduleExportRoutes } from "@/lib/produksi/module-export-routes";

const routes = moduleExportRoutes("gnm");
export const GET = routes.GET;
export const runtime = "nodejs";
