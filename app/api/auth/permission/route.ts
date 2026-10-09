import { withApi } from "@/lib/api-wrapper";
import { authOk } from "@/lib/http";
import { authenticate } from "@/lib/auth/guard";
import * as repo from "@/lib/auth/auth.repo";

/** GET /api/auth/permission  (Bearer) — full permission catalog */
export const GET = withApi(
  async ({ req }) => {
    authenticate(req);
    const rows = await repo.listPermissions();
    const permissions = rows.map((r) => ({
      id: Number(r.id),
      code: r.code,
      description: r.description,
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));
    return authOk(permissions, 200);
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
