import { cookies } from "next/headers";
import { cache } from "react";
import { ensureBootstrapped } from "@/lib/bootstrap";
import type { AuthUser } from "@/lib/client/types";
import { computeEffectivePermissions, toPublicUser } from "./auth-dto";
import * as repo from "./auth.repo";
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from "./cookies";
import { verifyAccessToken, verifyRefreshToken } from "./jwt";

function toClientAuthUser(pub: ReturnType<typeof toPublicUser>): AuthUser {
  return {
    id: pub.id,
    username: pub.username,
    full_name: pub.full_name,
    role_id: pub.role_id,
    role_name: pub.role_name,
    permissions: pub.permissions,
    created_at:
      pub.created_at instanceof Date ? pub.created_at.toISOString() : String(pub.created_at),
    updated_at:
      pub.updated_at instanceof Date ? pub.updated_at.toISOString() : String(pub.updated_at),
  };
}

export const getServerSession = cache(async (): Promise<AuthUser | null> => {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

  let userId = 0;
  if (accessToken) {
    const payload = verifyAccessToken(accessToken);
    if (payload) userId = Number(payload.sub);
  }

  if (!userId && refreshToken) {
    const payload = verifyRefreshToken(refreshToken);
    if (payload) userId = Number(payload.sub);
  }

  if (!Number.isFinite(userId) || userId <= 0) return null;

  await ensureBootstrapped();
  const user = await repo.findUserById(userId);
  if (!user || !user.is_active) return null;

  const permissions = await computeEffectivePermissions(user.id, user.role_id);
  return toClientAuthUser(toPublicUser(user, permissions));
});
