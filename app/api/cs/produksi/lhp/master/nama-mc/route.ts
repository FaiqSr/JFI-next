import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, enforceLhpArea, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS, LHP_AREAS, type LhpArea } from "@/lib/constants";
import { listNamaMc } from "@/lib/lhp/lhp-master.service";

/** GET /api/cs/produksi/lhp/master/nama-mc  (lhp:master:read + area) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_MASTER_READ);

    const area = (searchParams.get("area") ?? "").toUpperCase();
    if (!LHP_AREAS.includes(area as LhpArea)) {
      return csError(`area must be one of ${LHP_AREAS.join(", ")}`, 400);
    }
    enforceLhpArea(user, area);

    const data = await listNamaMc(area);
    return jsonResponse({ data }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
