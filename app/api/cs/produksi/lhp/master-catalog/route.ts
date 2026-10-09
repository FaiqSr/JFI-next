import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { MASTER_CATALOG_SCHEMA } from "@/lib/validation/lhp.schema";
import * as repo from "@/lib/lhp/lhp-master.repo";

/** GET /api/cs/produksi/lhp/master-catalog  (production:entry:create, no area scope) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.PRODUCTION_ENTRY_CREATE);

    const parsed = MASTER_CATALOG_SCHEMA.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      return csError("area must be one of RING_1, RING_2, RING_3, SE", 400);
    }
    const result = { area: parsed.data.area, machines: await repo.masterCatalog(parsed.data.area) };
    return jsonResponse(result, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
