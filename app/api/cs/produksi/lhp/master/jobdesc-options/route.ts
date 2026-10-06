import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS, LHP_AREAS, type LhpArea } from "@/lib/constants";
import { listJobdescOptions } from "@/lib/lhp/lhp-master.service";

/**
 * GET /api/cs/produksi/lhp/master/jobdesc-options
 * (production:entry:access, deliberately NO area scoping — operators may read any area)
 */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.PRODUCTION_ENTRY_ACCESS);

    const area = (searchParams.get("area") ?? "").toUpperCase();
    if (!LHP_AREAS.includes(area as LhpArea)) {
      return csError(`area must be one of ${LHP_AREAS.join(", ")}`, 400);
    }

    const data = await listJobdescOptions(area);
    return jsonResponse({ data }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
