import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { authenticate, enforceLhpArea, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { EXPORT_SCHEMA } from "@/lib/validation/lhp.schema";
import { buildLhpExport } from "@/lib/lhp/lhp.service";

/** GET /api/cs/produksi/lhp/export  (lhp:read + area scope, heavy) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_READ);

    const query = EXPORT_SCHEMA.parse(Object.fromEntries(searchParams));
    enforceLhpArea(user, query.area);

    const result = await buildLhpExport({
      area: query.area,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      search: query.search,
    });

    return jsonResponse({ data: result.data, summary: result.summary, truncated: result.truncated }, 200);
  },
  { envelope: "cs", heavy: true },
);

export const runtime = "nodejs";
