import { withApi } from "@/lib/api-wrapper";
import { AppError, authOk } from "@/lib/http";
import { authenticate } from "@/lib/auth/guard";
import { updateProfileSchema } from "@/lib/validation/auth.schema";
import { hashPassword } from "@/lib/auth/password";
import { computeEffectivePermissions, toPublicUser, type PublicUser } from "@/lib/auth/auth-dto";
import * as repo from "@/lib/auth/auth.repo";

async function getProfile(userId: number): Promise<PublicUser> {
  const user = await repo.findUserById(userId);
  if (!user) throw new AppError("User not found", 404);
  const permissions = await computeEffectivePermissions(user.id, user.role_id);
  return toPublicUser(user, permissions);
}

/** GET /api/auth/user/now */
export const GET = withApi(
  async ({ req }) => {
    const user = authenticate(req);
    const profile = await getProfile(user.id);
    return authOk(profile, 200);
  },
  { envelope: "auth" },
);

/** PATCH /api/auth/user/now */
export const PATCH = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    const patch = updateProfileSchema.parse(await body());

    const data: { full_name?: string; password?: string } = {};
    if (patch.full_name !== undefined) data.full_name = patch.full_name;
    if (patch.password !== undefined) data.password = await hashPassword(patch.password);

    const existing = await repo.findUserById(user.id);
    if (!existing) throw new AppError("User not found", 404);

    await repo.updateUser(user.id, data);
    const profile = await getProfile(user.id);
    return authOk(profile, 200, "Profile updated successfully");
  },
  { envelope: "auth" },
);

/** DELETE /api/auth/user/now */
export const DELETE = withApi(
  async ({ req }) => {
    const user = authenticate(req);
    const affected = await repo.deleteUser(user.id);
    if (affected === 0) throw new AppError("User not found", 404);
    return authOk(null, 200, "Account deleted successfully");
  },
  { envelope: "auth" },
);

export const runtime = "nodejs";
