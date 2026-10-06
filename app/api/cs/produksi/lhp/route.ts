import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { authenticate, enforceLhpArea, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { NORMAL_SCHEMA } from "@/lib/validation/lhp.schema";
import { buildLhp } from "@/lib/lhp/lhp.service";

/** GET /api/cs/produksi/lhp  (lhp:read + area scope) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_READ);

    const query = NORMAL_SCHEMA.parse(Object.fromEntries(searchParams));
    enforceLhpArea(user, query.area);

    const result = await buildLhp(
      {
        area: query.area,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        search: query.search,
      },
      { page: query.page ?? 1, pageSize: query.pageSize ?? 15 },
    );

    return jsonResponse(
      {
        data: result.data,
        summary: result.summary,
        summaryCapped: result.summaryCapped,
        truncated: result.truncated,
        pagination: result.pagination,
      },
      200,
    );
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
