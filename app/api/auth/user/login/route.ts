import { withApi } from "@/lib/api-wrapper";
import { authOk } from "@/lib/http";
import { loginSchema } from "@/lib/validation/auth.schema";
import * as authService from "@/lib/auth/auth.service";

/** POST /api/auth/user/login */
export const POST = withApi(
  async ({ body }) => {
    const { username, password } = loginSchema.parse(await body());
    const tokens = await authService.login(username, password);
    return authOk(tokens, 200);
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
