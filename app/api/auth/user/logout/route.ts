import { withApi } from "@/lib/api-wrapper";
import { authOk } from "@/lib/http";
import { clearAuthCookies } from "@/lib/auth/cookies";

export const POST = withApi(
  async ({ req }) => {
    return clearAuthCookies(authOk(null, 200, "Logged out successfully"), req);
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
