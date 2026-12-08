import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS, LHP_AREAS, type LhpArea } from "@/lib/constants";
import * as repo from "@/lib/lhp/lhp-master.repo";

/**
 * GET /api/cs/produksi/lhp/master/jobdesc-options
 * (production:entry:access or dashboard:access, deliberately NO area scoping)
 */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.PRODUCTION_ENTRY_ACCESS, PERMISSIONS.DASHBOARD_ACCESS);

    const area = (searchParams.get("area") ?? "").toUpperCase();
    if (!LHP_AREAS.includes(area as LhpArea)) {
      return csError(`area must be one of ${LHP_AREAS.join(", ")}`, 400);
    }

    const data = await repo.distinctJobdesc(area);
    return jsonResponse({ data }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
