import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, enforceModuleArea, requirePermission, scopedArea } from "@/lib/auth/guard";
import { MODULE_CODES, PERMISSIONS, type ModuleCode } from "@/lib/constants";
import { parsePagination } from "@/lib/utils";
import { getAllData } from "@/lib/produksi/dashboard.service";

/** Legacy alias map: `ring1`..`gnm` are also accepted for the `module` param. */
const MODULE_ALIASES: Record<string, ModuleCode> = {
  ring1: "RING_1",
  ring2: "RING_2",
  ring3: "RING_3",
  djg: "DJG",
  se: "SE",
  gnm: "GNM",
};

/** GET /api/cs/produksi/dashboard/all-data  (dashboard:access, heavy) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.DASHBOARD_ACCESS);

    const rawModule = searchParams.get("module") ?? undefined;
    let moduleCode: ModuleCode | undefined;
    if (rawModule !== undefined) {
      const upper = rawModule.toUpperCase().replace(/-/g, "_");
      if (MODULE_CODES.includes(upper as ModuleCode)) {
        moduleCode = upper as ModuleCode;
      } else if (MODULE_ALIASES[rawModule.toLowerCase()]) {
        moduleCode = MODULE_ALIASES[rawModule.toLowerCase()];
      } else {
        return csError(`module must be one of: ${MODULE_CODES.join(", ")}`, 400);
      }
    }

    // Callers holding area rules are scoped to the areas they may read; a
    // single-area caller is pinned, a multi-area caller may choose but must hold
    // a rule for the requested area.
    const pinned = scopedArea(user);
    if (pinned) {
      if (moduleCode !== undefined) enforceModuleArea(user, moduleCode);
      moduleCode = pinned;
    } else if (moduleCode !== undefined) {
      enforceModuleArea(user, moduleCode);
    }

    const { page, pageSize } = parsePagination(searchParams, {
      defaultPageSize: 15,
      maxPageSize: 100,
    });

    const result = await getAllData({ module: moduleCode, page, pageSize });
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(result.data)) {
      data[key] = value.rows;
    }

    return jsonResponse({ data, pagination: result.pagination, totals: result.totals }, 200);
  },
  { envelope: "cs", heavy: true },
);

export const runtime = "nodejs";
