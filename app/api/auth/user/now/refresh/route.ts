import { withApi } from "@/lib/api-wrapper";
import { authOk } from "@/lib/http";
import { refreshTokenSchema } from "@/lib/validation/auth.schema";
import * as authService from "@/lib/auth/auth.service";

/** POST /api/auth/user/now/refresh */
export const POST = withApi(
  async ({ body }) => {
    const { refreshToken } = refreshTokenSchema.parse(await body());
    const tokens = await authService.refreshAccessToken(refreshToken);
    return authOk(tokens, 200);
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
