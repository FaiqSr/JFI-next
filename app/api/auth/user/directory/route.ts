import { withApi } from "@/lib/api-wrapper";
import { authOk, buildPagination } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { directoryQuerySchema } from "@/lib/validation/auth.schema";
import * as authService from "@/lib/auth/auth.service";

/** GET /api/auth/user/directory  (users:read) — pageSize default 100 */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.USERS_READ);

    const query = directoryQuerySchema.parse({
      role_name: searchParams.get("role_name") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    });

    const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(query.pageSize ?? "100", 10) || 100));

    const { rows, total } = await authService.listDirectory({
      roleName: query.role_name,
      page,
      pageSize,
    });
    return authOk(rows, 200, undefined, buildPagination(page, pageSize, total));
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
