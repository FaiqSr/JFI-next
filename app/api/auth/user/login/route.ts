import { withApi } from "@/lib/api-wrapper";
import { AppError, authOk } from "@/lib/http";
import { loginSchema } from "@/lib/validation/auth.schema";
import { attachAuthCookies } from "@/lib/auth/cookies";
import { signAccessToken, signRefreshToken } from "@/lib/auth/jwt";
import { verifyPassword } from "@/lib/auth/password";
import { computeEffectivePermissions } from "@/lib/auth/auth-dto";
import * as repo from "@/lib/auth/auth.repo";

export const POST = withApi(
  async ({ req, body }) => {
    const { username, password } = loginSchema.parse(await body());

    const user = await repo.findUserByUsername(username);
    if (!user || !(await verifyPassword(password, user.password)) || !user.is_active) {
      throw new AppError("Invalid username or password", 401);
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
    const refreshToken = signRefreshToken(user.id);

    return attachAuthCookies(authOk({ accessToken, refreshToken }, 200), req, {
      accessToken,
      refreshToken,
    });
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
