"use client";

import { ApiError, authedFetch, buildQuery, publicFetch } from "./http";
import { tokenStore } from "./token";
import type { AuthEnvelope, AuthUser, DirectoryUser, Paginated, Permission, Role } from "./types";

/**
 * Auth API client. Unwraps the `{ status, data, message?, pagination? }` envelope.
 * Auth payloads use snake_case fields (`full_name`, `role_name`, `created_at`).
 */

async function parseEnvelope<T>(res: Response): Promise<T> {
  let body: (AuthEnvelope<T> & { message?: string }) | null = null;
  try {
    body = (await res.json()) as AuthEnvelope<T> & { message?: string };
  } catch {
    body = null;
  }
  if (!res.ok) {
    throw new ApiError(res.status, body?.message ?? `Gagal (HTTP ${res.status})`);
  }
  if (!body || body.data === undefined) {
    throw new ApiError(res.status, "Respons server tidak valid");
  }
  return body.data;
}

async function authedEnvelope<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await authedFetch(path, init);
  if (!res) throw new ApiError(401, "Sesi berakhir. Silakan masuk kembali.");
  return parseEnvelope<T>(res);
}

async function authedPage<T>(path: string, init: RequestInit = {}): Promise<Paginated<T>> {
  const res = await authedFetch(path, init);
  if (!res) throw new ApiError(401, "Sesi berakhir. Silakan masuk kembali.");
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(res.status, body?.message ?? `Gagal (HTTP ${res.status})`);
  }
  const body = (await res.json()) as AuthEnvelope<T[]>;
  return {
    data: body.data ?? [],
    pagination: body.pagination ?? { page: 1, pageSize: 20, total: 0, totalPages: 1 },
  };
}

/* ─────────────────────────────── auth ─────────────────────────────── */

export async function login(
  username: string,
  password: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  const res = await publicFetch("/api/auth/user/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  return parseEnvelope<{ accessToken: string; refreshToken: string }>(res);
}

export async function getMe(): Promise<AuthUser> {
  return authedEnvelope<AuthUser>("/api/auth/user/now");
}

export async function updateProfile(patch: {
  full_name?: string;
  password?: string;
}): Promise<AuthUser> {
  return authedEnvelope<AuthUser>("/api/auth/user/now", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  });
}

/* ─────────────────────────── users / roles / permissions ─────────────────────────── */

export async function listUsers(params: {
  page?: number;
  pageSize?: number;
  search?: string;
}): Promise<Paginated<AuthUser>> {
  return authedPage<AuthUser>(
    `/api/auth/user${buildQuery({ page: params.page ?? 1, pageSize: params.pageSize ?? 20, search: params.search })}`,
  );
}

export async function getUser(userId: number): Promise<AuthUser> {
  return authedEnvelope<AuthUser>(`/api/auth/user${buildQuery({ user_id: userId })}`);
}

export async function createUser(input: {
  username: string;
  password: string;
  full_name: string;
  role_id: number;
}): Promise<AuthUser> {
  return authedEnvelope<AuthUser>("/api/auth/user", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function updateUser(
  id: number,
  patch: { username?: string; full_name?: string; password?: string; role_id?: number },
): Promise<AuthUser> {
  return authedEnvelope<AuthUser>(`/api/auth/user${buildQuery({ id })}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  });
}

export async function deleteUser(id: number): Promise<void> {
  await authedEnvelope<null>(`/api/auth/user${buildQuery({ id })}`, { method: "DELETE" });
}

export async function getDirectory(roleName?: string): Promise<Paginated<DirectoryUser>> {
  return authedPage<DirectoryUser>(
    `/api/auth/user/directory${buildQuery({ role_name: roleName, pageSize: 100 })}`,
  );
}

export async function getPermissionOverrides(
  userId: number,
): Promise<{ user_id: number; overrides: { code: string; effect: string }[] }> {
  return authedEnvelope(`/api/auth/user/permission-overrides${buildQuery({ user_id: userId })}`);
}

export async function setPermissionOverrides(
  userId: number,
  overrides: { code: string; effect: "ALLOW" | "DENY" }[],
): Promise<{ user_id: number; overrides: { code: string; effect: string }[] }> {
  return authedEnvelope(`/api/auth/user/permission-overrides${buildQuery({ user_id: userId })}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ overrides }),
  });
}

export async function listRoles(params: {
  page?: number;
  pageSize?: number;
  search?: string;
}): Promise<Paginated<Role>> {
  return authedPage<Role>(
    `/api/auth/role${buildQuery({ page: params.page ?? 1, pageSize: params.pageSize ?? 20, search: params.search })}`,
  );
}

export async function createRole(input: { name: string; description?: string }): Promise<Role> {
  return authedEnvelope<Role>("/api/auth/role", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function updateRole(
  id: number,
  patch: { name?: string; description?: string | null },
): Promise<Role> {
  return authedEnvelope<Role>(`/api/auth/role${buildQuery({ id })}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  });
}

export async function deleteRole(id: number): Promise<void> {
  await authedEnvelope<null>(`/api/auth/role${buildQuery({ id })}`, { method: "DELETE" });
}

export async function listPermissions(): Promise<Permission[]> {
  return authedEnvelope<Permission[]>("/api/auth/permission");
}

export async function setRolePermissions(
  roleId: number,
  permissions: string[],
): Promise<{ role_id: number; permissions: string[] }> {
  return authedEnvelope(`/api/auth/permission/role${buildQuery({ id: roleId })}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ permissions }),
  });
}

/** Applies tokens then returns the current user; used by the login flow. */
export async function bootstrapSession(tokens: {
  accessToken: string;
  refreshToken: string;
}): Promise<AuthUser> {
  tokenStore.setTokens(tokens.accessToken, tokens.refreshToken);
  return getMe();
}
