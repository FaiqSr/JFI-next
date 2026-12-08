import { beforeEach, describe, expect, it, vi } from "vitest";

// The session routes now call the repo + jwt/password utilities directly.
vi.mock("@/lib/auth/auth.repo", () => ({
  findUserByUsername: vi.fn(),
  findUserById: vi.fn(),
  findRoleById: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
  rolePermissionCodes: vi.fn().mockResolvedValue([]),
  userOverrides: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/lib/auth/password", () => ({
  hashPassword: vi.fn(async (p: string) => `hashed:${p}`),
  verifyPassword: vi.fn(),
}));
vi.mock("@/lib/auth/jwt", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/jwt")>();
  return {
    // Keep the real sign/verify access-token helpers so `tokenFor` + `authenticate`
    // exercise the real verification path; only stub the refresh verifier.
    ...actual,
    verifyRefreshToken: vi.fn(),
  };
});

import * as repo from "@/lib/auth/auth.repo";
import * as jwt from "@/lib/auth/jwt";
import * as password from "@/lib/auth/password";
import { POST as loginPost } from "@/app/api/auth/user/login/route";
import { POST as logoutPost } from "@/app/api/auth/user/logout/route";
import { GET as nowGet, PATCH as nowPatch, DELETE as nowDelete } from "@/app/api/auth/user/now/route";
import { POST as refreshPost } from "@/app/api/auth/user/now/refresh/route";
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from "@/lib/auth/cookies";
import { makeRequest } from "../helpers/request";
import { makeUser, tokenFor } from "../helpers/auth";
import { expectAuthError, expectAuthOk } from "../helpers/envelope";

/** A Prisma UserRow-shaped fixture. */
function userRow(over: Record<string, unknown> = {}) {
  return {
    id: 7,
    username: "tester",
    password: "hashed",
    full_name: "Tester",
    role_id: 2,
    role_name: "FOREMAN",
    is_active: 1,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(repo.rolePermissionCodes).mockResolvedValue([]);
  vi.mocked(repo.userOverrides).mockResolvedValue([]);
  vi.mocked(repo.findRoleById).mockResolvedValue({
    id: 2,
    name: "FOREMAN",
    description: null,
    created_at: "",
    updated_at: "",
  });
});

describe("POST /api/auth/user/login", () => {
  it("200 with tokens on valid credentials", async () => {
    vi.mocked(repo.findUserByUsername).mockResolvedValue(userRow({ id: 7 }) as never);
    vi.mocked(password.verifyPassword).mockResolvedValue(true);

    const res = await loginPost(
      makeRequest("/api/auth/user/login", { method: "POST", body: { username: "admin", password: "admin12345" } }),
    );

    const body = await expectAuthOk<{ accessToken: string; refreshToken: string }>(res, 200);
    expect(typeof body.data.accessToken).toBe("string");
    expect(body.data.accessToken.length).toBeGreaterThan(0);
  });

  it("400 with the auth error envelope (has `status`) on schema violation", async () => {
    const res = await loginPost(
      makeRequest("/api/auth/user/login", { method: "POST", body: { username: "" } }),
    );
    const body = await expectAuthError(res, 400);
    expect(body).toHaveProperty("errors");
    expect(vi.mocked(repo.findUserByUsername)).not.toHaveBeenCalled();
  });

  it("401 when the credentials are rejected", async () => {
    vi.mocked(repo.findUserByUsername).mockResolvedValue(null);

    const res = await loginPost(
      makeRequest("/api/auth/user/login", { method: "POST", body: { username: "x", password: "y" } }),
    );
    await expectAuthError(res, 401);
  });
});

describe("GET /api/auth/user/now", () => {
  it("401 without a token", async () => {
    const res = await nowGet(makeRequest("/api/auth/user/now"));
    await expectAuthError(res, 401);
  });

  it("200 with the caller's profile", async () => {
    vi.mocked(repo.findUserById).mockResolvedValue(userRow({ id: 7 }) as never);

    const res = await nowGet(makeRequest("/api/auth/user/now", { token: tokenFor(makeUser({ id: 7 })) }));

    const body = await expectAuthOk<{ id: number }>(res, 200);
    expect(body.data.id).toBe(7);
    expect(vi.mocked(repo.findUserById)).toHaveBeenCalledWith(7);
  });
});

describe("PATCH /api/auth/user/now", () => {
  it("400 on invalid body", async () => {
    const user = makeUser();
    const res = await nowPatch(
      makeRequest("/api/auth/user/now", { method: "PATCH", token: tokenFor(user), body: {} }),
    );
    await expectAuthError(res, 400);
  });

  it("200 with a success message", async () => {
    vi.mocked(repo.findUserById).mockResolvedValue(userRow({ id: 3 }) as never);

    const res = await nowPatch(
      makeRequest("/api/auth/user/now", {
        method: "PATCH",
        token: tokenFor(makeUser({ id: 3 })),
        body: { full_name: "New Name" },
      }),
    );

    const body = await expectAuthOk(res, 200);
    expect(body.message).toBe("Profile updated successfully");
  });
});

describe("DELETE /api/auth/user/now", () => {
  it("401 without a token", async () => {
    await expectAuthError(await nowDelete(makeRequest("/api/auth/user/now", { method: "DELETE" })), 401);
  });

  it("200 and deletes the caller id", async () => {
    vi.mocked(repo.deleteUser).mockResolvedValue(1);

    const res = await nowDelete(
      makeRequest("/api/auth/user/now", { method: "DELETE", token: tokenFor(makeUser({ id: 12 })) }),
    );

    await expectAuthOk(res, 200);
    expect(vi.mocked(repo.deleteUser)).toHaveBeenCalledWith(12);
  });
});

describe("POST /api/auth/user/now/refresh", () => {
  it("400 when refreshToken is missing", async () => {
    const res = await refreshPost(
      makeRequest("/api/auth/user/now/refresh", { method: "POST", body: {} }),
    );
    await expectAuthError(res, 400);
  });

  it("200 with a new access token", async () => {
    vi.mocked(jwt.verifyRefreshToken).mockReturnValue({ sub: "7" } as never);
    vi.mocked(repo.findUserById).mockResolvedValue(userRow({ id: 7 }) as never);

    const res = await refreshPost(
      makeRequest("/api/auth/user/now/refresh", {
        method: "POST",
        body: { refreshToken: "old.refresh" },
      }),
    );

    const body = await expectAuthOk<{ accessToken: string }>(res, 200);
    expect(typeof body.data.accessToken).toBe("string");
    expect(body.data.accessToken.length).toBeGreaterThan(0);
  });

  it("200 using HTTP-only refresh cookie when body is empty", async () => {
    vi.mocked(jwt.verifyRefreshToken).mockReturnValue({ sub: "7" } as never);
    vi.mocked(repo.findUserById).mockResolvedValue(userRow({ id: 7 }) as never);

    const res = await refreshPost(
      makeRequest("/api/auth/user/now/refresh", {
        method: "POST",
        headers: { cookie: `${REFRESH_COOKIE_NAME}=cookie.refresh` },
      }),
    );

    const body = await expectAuthOk<{ accessToken: string }>(res, 200);
    expect(body.data.accessToken.length).toBeGreaterThan(0);
    expect(res.headers.get("set-cookie")).toContain(`${ACCESS_COOKIE_NAME}=`);
  });
});

describe("HTTP-only cookie session", () => {
  it("login sets HttpOnly access and refresh cookies", async () => {
    vi.mocked(repo.findUserByUsername).mockResolvedValue(userRow({ id: 7 }) as never);
    vi.mocked(password.verifyPassword).mockResolvedValue(true);

    const res = await loginPost(
      makeRequest("/api/auth/user/login", { method: "POST", body: { username: "admin", password: "admin12345" } }),
    );
    await expectAuthOk(res, 200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${ACCESS_COOKIE_NAME}=`);
    expect(setCookie).toContain(`${REFRESH_COOKIE_NAME}=`);
    expect(setCookie).toContain("HttpOnly");
  });

  it("GET /api/auth/user/now authenticates via access cookie", async () => {
    vi.mocked(repo.findUserById).mockResolvedValue(userRow({ id: 7 }) as never);
    const token = tokenFor(makeUser({ id: 7 }));

    const res = await nowGet(
      makeRequest("/api/auth/user/now", {
        headers: { cookie: `${ACCESS_COOKIE_NAME}=${token}` },
      }),
    );
    const body = await expectAuthOk<{ id: number }>(res, 200);
    expect(body.data.id).toBe(7);
  });

  it("POST /api/auth/user/logout clears both cookies", async () => {
    const res = await logoutPost(makeRequest("/api/auth/user/logout", { method: "POST" }));
    await expectAuthOk(res, 200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${ACCESS_COOKIE_NAME}=;`);
    expect(setCookie).toContain(`${REFRESH_COOKIE_NAME}=;`);
    expect(setCookie).toContain("Max-Age=0");
  });
});
