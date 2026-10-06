import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { parseLogQuery, readLogs, type LogTable } from "@/lib/log.service.read";

/** Factory for the three heavy log-read endpoints. */
export function logRoute(table: LogTable) {
  return withApi(
    async ({ req, searchParams }) => {
      const user = authenticate(req);
      requirePermission(user, PERMISSIONS.DASHBOARD_ACCESS);

      const query = parseLogQuery(searchParams);
      const page = await readLogs(table, query);
      return jsonResponse({ data: page.data, count: page.count, cursor: page.cursor }, 200);
    },
    { envelope: "cs", heavy: true },
  );
}
