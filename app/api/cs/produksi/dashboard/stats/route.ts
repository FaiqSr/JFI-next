import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import {
  authenticate,
  enforceModuleArea,
  isAdminBypass,
  requirePermission,
  scopedArea,
} from "@/lib/auth/guard";
import { MODULE_CODES, PERMISSIONS, type ModuleCode } from "@/lib/constants";
import { parseDateFilter } from "@/lib/utils";
import { buildDashboardStats } from "@/lib/produksi/dashboard-stats.repo";

/** GET /api/cs/produksi/dashboard/stats  (dashboard:access) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.DASHBOARD_ACCESS);

    const moduleParam = searchParams.get("module") ?? undefined;
    if (moduleParam !== undefined && !MODULE_CODES.includes(moduleParam as ModuleCode)) {
      return csError(`module must be one of: ${MODULE_CODES.join(", ")}`, 400);
    }

    // Pemanggil dengan area rule di-scope ke area yang diizinkan:
    // pemanggil 1 area dikunci ke area tersebut; multi-area boleh memilih asal punya rule.
    let moduleFilter: ModuleCode | undefined = moduleParam as ModuleCode | undefined;
    const pinned = scopedArea(user);
    if (pinned) {
      if (moduleParam !== undefined) enforceModuleArea(user, moduleParam as ModuleCode);
      moduleFilter = pinned;
    } else if (moduleParam !== undefined) {
      enforceModuleArea(user, moduleParam as ModuleCode);
    }

    const { filter, error } = parseDateFilter(searchParams);
    if (error) return csError(error, 400);

    const canReadEfficiency =
      isAdminBypass(user) || user.permissions.includes(PERMISSIONS.LHP_READ);

    const data = await buildDashboardStats({
      dateFrom: filter.from,
      dateTo: filter.to,
      module: moduleFilter,
      canReadEfficiency,
    });
    return jsonResponse({ data }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
