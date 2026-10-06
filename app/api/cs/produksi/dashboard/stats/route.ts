import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { MODULE_CODES, PERMISSIONS, type ModuleCode } from "@/lib/constants";
import { parseDateFilter } from "@/lib/utils";
import { getStats } from "@/lib/produksi/dashboard.service";

/** GET /api/cs/produksi/dashboard/stats  (dashboard:access) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.DASHBOARD_ACCESS);

    const moduleParam = searchParams.get("module") ?? undefined;
    if (moduleParam !== undefined && !MODULE_CODES.includes(moduleParam as ModuleCode)) {
      return csError(`module must be one of: ${MODULE_CODES.join(", ")}`, 400);
    }

    const { filter, error } = parseDateFilter(searchParams);
    if (error) return csError(error, 400);

    const data = await getStats({
      dateFrom: filter.from,
      dateTo: filter.to,
      module: moduleParam as ModuleCode | undefined,
    });
    return jsonResponse({ data }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
