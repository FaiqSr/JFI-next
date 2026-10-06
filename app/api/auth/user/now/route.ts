import { withApi } from "@/lib/api-wrapper";
import { authOk } from "@/lib/http";
import { authenticate } from "@/lib/auth/guard";
import { updateProfileSchema } from "@/lib/validation/auth.schema";
import * as authService from "@/lib/auth/auth.service";

/** GET /api/auth/user/now */
export const GET = withApi(
  async ({ req }) => {
    const user = authenticate(req);
    const profile = await authService.getProfile(user.id);
    return authOk(profile, 200);
  },
  { envelope: "auth" },
);

/** PATCH /api/auth/user/now */
export const PATCH = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    const patch = updateProfileSchema.parse(await body());
    const profile = await authService.updateProfile(user.id, patch);
    return authOk(profile, 200, "Profile updated successfully");
  },
  { envelope: "auth" },
);

/** DELETE /api/auth/user/now */
export const DELETE = withApi(
  async ({ req }) => {
    const user = authenticate(req);
    await authService.deleteSelf(user.id);
    return authOk(null, 200, "Account deleted successfully");
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
