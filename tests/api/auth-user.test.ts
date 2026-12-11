import { beforeEach, describe, expect, it, vi } from "vitest";

// The auth routes now call the repo directly; mock the data access + password hasher.
vi.mock("@/lib/auth/auth.repo", () => ({
  findUserByUsername: vi.fn(),
  findUserById: vi.fn(),
  findRoleById: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
  listUsers: vi.fn(),
  listDirectory: vi.fn(),
  userOverrides: vi.fn(),
  replaceUserOverrides: vi.fn(),
  rolePermissionCodes: vi.fn(),
  listPermissions: vi.fn(),
}));
vi.mock("@/lib/auth/password", () => ({
  hashPassword: vi.fn(async (p: string) => `hashed:${p}`),
  verifyPassword: vi.fn(),
}));

import * as repo from "@/lib/auth/auth.repo";
import { POST as userPost, GET as userGet, PATCH as userPatch, DELETE as userDelete } from "@/app/api/auth/user/route";
import { GET as directoryGet } from "@/app/api/auth/user/directory/route";
import { GET as overridesGet, PUT as overridesPut } from "@/app/api/auth/user/permission-overrides/route";
import { PERMISSIONS } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { makeAdmin, makeUser, tokenFor } from "../helpers/auth";
import { expectAuthError, expectAuthOk, expectForbidden, expectUnauthorized } from "../helpers/envelope";

const manager = makeUser({ id: 1, username: "mgr", permissions: [PERMISSIONS.USERS_MANAGE, PERMISSIONS.USERS_READ] });
const nobody = makeUser({ id: 2, username: "nobody", permissions: [] });

/** A Prisma UserRow-shaped fixture. */
function userRow(over: Record<string, unknown> = {}) {
  return {
    id: 5,
    username: "budi",
    password: "hashed",
    full_name: "Budi Setiawan",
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
  vi.mocked(repo.listPermissions).mockResolvedValue([]);
  vi.mocked(repo.findRoleById).mockResolvedValue({ id: 2, name: "FOREMAN", description: null, created_at: "", updated_at: "" });
  vi.mocked(repo.findUserById).mockResolvedValue(userRow() as never);
});

describe("/api/auth/user", () => {
  it("POST 401 without token", async () => {
    const res = await userPost(makeRequest("/api/auth/user", { method: "POST", body: {} }));
    await expectUnauthorized(res, "auth");
  });

  it("POST 403 without users:manage", async () => {
    const res = await userPost(
      makeRequest("/api/auth/user", { method: "POST", token: tokenFor(nobody), body: { username: "abc", password: "secret123", full_name: "A B", role_id: 2 } }),
    );
    await expectForbidden(res, "auth");
  });

  it("POST 400 on invalid payload", async () => {
    const res = await userPost(
      makeRequest("/api/auth/user", { method: "POST", token: tokenFor(manager), body: { username: "ab" } }),
    );
    await expectAuthError(res, 400);
  });

  it("POST 201 creates the user", async () => {
    vi.mocked(repo.findUserByUsername).mockResolvedValue(null);
    vi.mocked(repo.createUser).mockResolvedValue(5);
    vi.mocked(repo.findUserById).mockResolvedValue(userRow({ id: 5 }) as never);

    const res = await userPost(
      makeRequest("/api/auth/user", {
        method: "POST",
        token: tokenFor(manager),
        body: { username: "budi", password: "secret123", full_name: "Budi Setiawan", role_id: 2 },
      }),
    );
    const body = await expectAuthOk<{ id: number }>(res, 201);
    expect(body.data.id).toBe(5);
    expect(body.message).toBe("User created successfully");
  });

  it("GET 200 lists users with pagination", async () => {
    vi.mocked(repo.listUsers).mockResolvedValue({ rows: [userRow({ id: 1 })] as never, total: 1 });
    const res = await userGet(
      makeRequest("/api/auth/user", { token: tokenFor(manager), query: { page: 1, pageSize: 20 } }),
    );
    const body = await expectAuthOk(res, 200);
    expect(body).toHaveProperty("pagination");
    expect((body.pagination as { total: number }).total).toBe(1);
  });

  it("GET 200 forwards role_id filter to repo.listUsers", async () => {
    vi.mocked(repo.listUsers).mockResolvedValue({ rows: [], total: 0 });
    const res = await userGet(
      makeRequest("/api/auth/user", { token: tokenFor(manager), query: { role_id: 2 } }),
    );
    await expectAuthOk(res, 200);
    expect(vi.mocked(repo.listUsers)).toHaveBeenCalledWith(
      expect.objectContaining({ roleId: 2 }),
    );
  });

  it("GET 200 returns a single user when ?user_id is present", async () => {
    vi.mocked(repo.findUserById).mockResolvedValue(userRow({ id: 3 }) as never);
    const res = await userGet(
      makeRequest("/api/auth/user", { token: tokenFor(manager), query: { user_id: 3 } }),
    );
    const body = await expectAuthOk<{ id: number }>(res, 200);
    expect(body.data.id).toBe(3);
  });

  it("GET 400 when ?user_id is not a positive integer", async () => {
    const res = await userGet(
      makeRequest("/api/auth/user", { token: tokenFor(manager), query: { user_id: "abc" } }),
    );
    await expectAuthError(res, 400);
  });

  it("PATCH 400 when id is missing", async () => {
    const res = await userPatch(
      makeRequest("/api/auth/user", { method: "PATCH", token: tokenFor(manager), body: { full_name: "X" } }),
    );
    await expectAuthError(res, 400);
  });

  it("PATCH 200 updates by query id", async () => {
    vi.mocked(repo.findUserById).mockResolvedValue(userRow({ id: 4 }) as never);
    const res = await userPatch(
      makeRequest("/api/auth/user", {
        method: "PATCH",
        token: tokenFor(manager),
        query: { id: 4, full_name: "Baru" },
        body: { full_name: "Baru" },
      }),
    );
    await expectAuthOk(res, 200);
    expect(vi.mocked(repo.updateUser)).toHaveBeenCalledWith(4, { full_name: "Baru" });
  });

  it("DELETE 200 removes the user", async () => {
    vi.mocked(repo.deleteUser).mockResolvedValue(1);
    const res = await userDelete(
      makeRequest("/api/auth/user", { method: "DELETE", token: tokenFor(manager), query: { id: 8 }, body: { id: 8 } }),
    );
    const body = await expectAuthOk(res, 200);
    expect(body.message).toContain("deleted");
  });
});

describe("GET /api/auth/user/directory", () => {
  it("403 without users:read", async () => {
    const res = await directoryGet(
      makeRequest("/api/auth/user/directory", { token: tokenFor(nobody) }),
    );
    await expectForbidden(res, "auth");
  });

  it("401 without a token", async () => {
    const res = await directoryGet(makeRequest("/api/auth/user/directory"));
    await expectUnauthorized(res, "auth");
  });

  it("200 returns the directory page (admin bypass)", async () => {
    vi.mocked(repo.listDirectory).mockResolvedValue({
      rows: [{ id: 1, username: "a", full_name: "A", role_name: "FOREMAN", is_active: 1 }] as never,
      total: 1,
    });
    const res = await directoryGet(
      makeRequest("/api/auth/user/directory", { token: tokenFor(makeAdmin()), query: { role_name: "foreman" } }),
    );
    const body = await expectAuthOk(res, 200);
    expect(vi.mocked(repo.listDirectory)).toHaveBeenCalledWith({ roleName: "FOREMAN", limit: 100, offset: 0 });
    expect(body).toHaveProperty("pagination");
  });
});

describe("/api/auth/user/permission-overrides", () => {
  it("GET 400 without user_id", async () => {
    const res = await overridesGet(
      makeRequest("/api/auth/user/permission-overrides", { token: tokenFor(makeAdmin()) }),
    );
    await expectAuthError(res, 400);
  });

  it("GET 200 returns overrides for the user", async () => {
    vi.mocked(repo.userOverrides).mockResolvedValue([{ code: "lhp:read", effect: "ALLOW" }]);
    const res = await overridesGet(
      makeRequest("/api/auth/user/permission-overrides", { token: tokenFor(makeAdmin()), query: { user_id: 2 } }),
    );
    const body = await expectAuthOk<{ overrides: unknown[] }>(res, 200);
    expect(Array.isArray(body.data.overrides)).toBe(true);
  });

  it("PUT 403 without users:manage", async () => {
    const res = await overridesPut(
      makeRequest("/api/auth/user/permission-overrides", {
        method: "PUT",
        token: tokenFor(nobody),
        query: { user_id: 2 },
        body: { overrides: [] },
      }),
    );
    await expectForbidden(res, "auth");
  });

  it("PUT 200 replaces overrides", async () => {
    vi.mocked(repo.listPermissions).mockResolvedValue([
      { id: 1, code: "lhp:read", description: null, created_at: "", updated_at: "" },
    ]);
    const res = await overridesPut(
      makeRequest("/api/auth/user/permission-overrides", {
        method: "PUT",
        token: tokenFor(makeAdmin()),
        query: { user_id: 6 },
        body: { overrides: [{ code: "lhp:read", effect: "DENY" }] },
      }),
    );
    const body = await expectAuthOk(res, 200);
    expect(body.message).toBe("User permission overrides updated successfully");
    expect(vi.mocked(repo.replaceUserOverrides)).toHaveBeenCalledWith(6, [{ code: "lhp:read", effect: "DENY" }]);
  });

  it("PUT 400 on invalid effect value", async () => {
    const res = await overridesPut(
      makeRequest("/api/auth/user/permission-overrides", {
        method: "PUT",
        token: tokenFor(makeAdmin()),
        query: { user_id: 6 },
        body: { overrides: [{ code: "x", effect: "MAYBE" }] },
      }),
    );
    await expectAuthError(res, 400);
  });
});
