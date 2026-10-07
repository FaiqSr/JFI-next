import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, requireAreaRule, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { parseDateFilter } from "@/lib/utils";
import * as produksiService from "@/lib/produksi/produksi.service";

/**
 * Shared handler factory for `GET /api/cs/produksi/{module}/export`.
 *
 * A full-area Excel feed for the dashboard's export button. It bypasses
 * pagination (unlike the list route, whose `pageSize` caps at 100) and returns
 * every row for the active date/search filter up to `AREA_EXPORT_CAP`. Read
 * access is the same area rule that gates the list — `dashboard:access` plus
 * `production:<area>:read`.
 */
export function moduleExportRoutes(slug: string) {
  const mod = produksiService.moduleBySlugOrThrow(slug);

  const GET = withApi(
    async ({ req, searchParams }) => {
      const user = authenticate(req);
      requirePermission(user, PERMISSIONS.DASHBOARD_ACCESS);
      requireAreaRule(user, mod.code, "read");

      const { filter, error } = parseDateFilter(searchParams);
      if (error) return csError(error, 400);

      const result = await produksiService.exportEntries(mod, {
        search: searchParams.get("search") ?? undefined,
        dateFrom: filter.from,
        dateTo: filter.to,
      });

      return jsonResponse({ data: result.data, truncated: result.truncated }, 200);
    },
    { envelope: "cs", heavy: true },
  );

  return { GET, mod };
}
