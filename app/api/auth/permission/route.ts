import { withApi } from "@/lib/api-wrapper";
import { authOk } from "@/lib/http";
import { authenticate } from "@/lib/auth/guard";
import * as authService from "@/lib/auth/auth.service";

/** GET /api/auth/permission  (Bearer) — full permission catalog */
export const GET = withApi(
  async ({ req }) => {
    authenticate(req);
    const permissions = await authService.listPermissions();
    return authOk(permissions, 200);
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
