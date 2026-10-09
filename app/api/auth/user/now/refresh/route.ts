import { withApi } from "@/lib/api-wrapper";
import { AppError, authOk } from "@/lib/http";
import { refreshTokenSchema } from "@/lib/validation/auth.schema";
import { signAccessToken, verifyRefreshToken } from "@/lib/auth/jwt";
import { computeEffectivePermissions } from "@/lib/auth/auth-dto";
import * as repo from "@/lib/auth/auth.repo";

/** POST /api/auth/user/now/refresh */
export const POST = withApi(
  async ({ body }) => {
    const { refreshToken } = refreshTokenSchema.parse(await body());

    const payload = verifyRefreshToken(refreshToken);
    if (!payload) throw new AppError("Invalid or expired refresh token", 401);

    const userId = Number(payload.sub);
    const user = userId ? await repo.findUserById(userId) : null;
    if (!user || !user.is_active) {
      throw new AppError("Invalid or expired refresh token", 401);
    }

    const role = await repo.findRoleById(Number(user.role_id));
    if (!role) throw new AppError("Role does not exist", 400);

    const permissions = await computeEffectivePermissions(user.id, user.role_id);
    const accessToken = signAccessToken({
      id: user.id,
      username: user.username,
      role_id: user.role_id,
      role_name: role.name,
      permissions,
    });

    return authOk({ accessToken }, 200);
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
