import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { authenticate, enforceLhpArea, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { parseEfficiencyQuery, periodMetrics } from "@/lib/lhp/efficiency";
import {
  applySearch,
  buildFlat,
  groupRows,
  recapFooter,
  resolvePeriod,
  totalsToMetrics,
} from "@/lib/lhp/efficiency-report";

/** GET /api/cs/produksi/lhp/efficiency/recap  (lhp:read + area scope, heavy) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_READ);

    const view = "recap" as const;
    const query = parseEfficiencyQuery(searchParams, view);
    enforceLhpArea(user, query.area);

    const period = resolvePeriod(query);
    const { flat, warnings, complete, sourceCount } = await buildFlat(query, period);

    const groups = groupRows(flat, query, view);
    const searched = applySearch(groups, query, view);

    const summaryTotals =
      view === "recap" && query.entity === "machine" ? recapFooter(flat, query) : periodMetrics(flat);

    const start = (query.page - 1) * query.pageSize;
    const data = searched.slice(start, start + query.pageSize);

    return jsonResponse(
      {
        data,
        summary: totalsToMetrics(summaryTotals),
        metadata: null,
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total: searched.length,
          totalPages: Math.max(1, Math.ceil(searched.length / query.pageSize)),
        },
        period: { dateFrom: period.from ?? null, dateTo: period.to ?? null, dateBasis: "created_at" },
        unit: "minutes",
        complete,
        sourceCount,
        warnings: [...warnings],
      },
      200,
    );
  },
  { envelope: "cs", heavy: true },
);

export const runtime = "nodejs";
