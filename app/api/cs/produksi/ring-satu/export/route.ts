import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, requireAreaRule, requirePermission } from "@/lib/auth/guard";
import { AREA_EXPORT_CAP, MODULES, PERMISSIONS } from "@/lib/constants";
import { parseDateFilter, parseJobDescFilter } from "@/lib/utils";
import { applyOperatorName } from "@/lib/operator-name";
import * as repo from "@/lib/produksi/produksi.repo";

const mod = MODULES.ring1;

/**
 * GET /api/cs/produksi/ring-satu/export
 *
 * A full-area Excel feed for the dashboard's export button. It bypasses
 * pagination (unlike the list route, whose `pageSize` caps at 100) and returns
 * every row for the active date/search filter up to `AREA_EXPORT_CAP`. Read
 * access is the same area rule that gates the list.
 */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.DASHBOARD_ACCESS);
    requireAreaRule(user, mod.code, "read");

    const { filter, error } = parseDateFilter(searchParams);
    if (error) return csError(error, 400);

    const { rows, total } = await repo.listEntries(mod, {
      search: searchParams.get("search") ?? undefined,
      dateFrom: filter.from,
      dateTo: filter.to,
      jobDesc: parseJobDescFilter(searchParams),
      page: 1,
      pageSize: AREA_EXPORT_CAP,
    });

    const data = rows.map((row) => applyOperatorName(repo.toWire(row)));

    return jsonResponse({ data, truncated: total > data.length }, 200);
  },
  { envelope: "cs", heavy: true },
);

export const runtime = "nodejs";
