import { withApi } from "@/lib/api-wrapper";
import { authOk, buildPagination } from "@/lib/http";
import { authenticate, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { directoryQuerySchema } from "@/lib/validation/auth.schema";
import type { DirectoryUser } from "@/lib/auth/auth-dto";
import * as repo from "@/lib/auth/auth.repo";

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

    const { rows, total } = await repo.listDirectory({
      roleName: query.role_name,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });
    const data: DirectoryUser[] = rows.map((r) => ({
      id: Number(r.id),
      username: r.username,
      full_name: r.full_name,
      role_name: r.role_name,
      is_active: Boolean(r.is_active),
    }));

    return authOk(data, 200, undefined, buildPagination(page, pageSize, total));
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
