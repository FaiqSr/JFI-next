import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";
import { getEnv } from "../env";

/**
 * JWT HS256 access + refresh tokens.
 *
 * Access claims: `{ sub, username, role_id, role_name, permissions[] }` (15m).
 * Refresh claims: `{ sub }` (7d). Stateless — no rotation/revocation.
 */

export interface AccessTokenPayload {
  sub: string;
  username: string;
  role_id: number;
  role_name: string;
  permissions: string[];
}

export interface RefreshTokenPayload {
  sub: string;
}

export interface SignAccessInput {
  id: number;
  username: string;
  role_id: number;
  role_name: string;
  permissions: string[];
}

export function signAccessToken(user: SignAccessInput): string {
  const env = getEnv();
  const payload = {
    username: user.username,
    role_id: user.role_id,
    role_name: user.role_name,
    permissions: user.permissions,
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    subject: String(user.id),
    expiresIn: env.ACCESS_TOKEN_EXPIRES_IN,
    algorithm: "HS256",
  } as SignOptions);
}

export function signRefreshToken(userId: number): string {
  const env = getEnv();
  return jwt.sign({}, env.JWT_REFRESH_SECRET, {
    subject: String(userId),
    expiresIn: env.REFRESH_TOKEN_EXPIRES_IN,
    algorithm: "HS256",
  } as SignOptions);
}

/**
 * Verifies an access token. Returns null on any failure.
 * Tolerates legacy tokens (claim `role`, no `permissions`).
 */
export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    const env = getEnv();
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] });
    if (typeof decoded === "string") return null;
    const raw = decoded as Record<string, unknown>;

    const roleName = String(raw.role_name ?? raw.role ?? "");
    const permissions = Array.isArray(raw.permissions)
      ? raw.permissions.map((p) => String(p))
      : [];

    return {
      sub: String(raw.sub ?? ""),
      username: String(raw.username ?? ""),
      role_id: Number(raw.role_id ?? 0),
      role_name: roleName,
      permissions,
    };
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): RefreshTokenPayload | null {
  try {
    const env = getEnv();
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ["HS256"] });
    if (typeof decoded === "string") return null;
    const raw = decoded as Record<string, unknown>;
    if (raw.sub === undefined || raw.sub === null) return null;
    return { sub: String(raw.sub) };
  } catch {
    return null;
  }
}
