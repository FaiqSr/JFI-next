import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/auth.service", () => ({
  createUser: vi.fn(),
  listUsers: vi.fn(),
  getUserById: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
  listDirectory: vi.fn(),
  getOverrides: vi.fn(),
  setOverrides: vi.fn(),
}));

import * as authService from "@/lib/auth/auth.service";
import { POST as userPost, GET as userGet, PATCH as userPatch, DELETE as userDelete } from "@/app/api/auth/user/route";
import { GET as directoryGet } from "@/app/api/auth/user/directory/route";
import { GET as overridesGet, PUT as overridesPut } from "@/app/api/auth/user/permission-overrides/route";
import { PERMISSIONS } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { makeAdmin, makeUser, tokenFor } from "../helpers/auth";
import { expectAuthError, expectAuthOk, expectForbidden, expectUnauthorized } from "../helpers/envelope";

const manager = makeUser({ id: 1, username: "mgr", permissions: [PERMISSIONS.USERS_MANAGE, PERMISSIONS.USERS_READ] });
const nobody = makeUser({ id: 2, username: "nobody", permissions: [] });

beforeEach(() => {
  vi.clearAllMocks();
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
    vi.mocked(authService.createUser).mockResolvedValue({ id: 5, username: "budi" } as never);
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
    vi.mocked(authService.listUsers).mockResolvedValue({ rows: [{ id: 1 }] as never, total: 1 });
    const res = await userGet(
      makeRequest("/api/auth/user", { token: tokenFor(manager), query: { page: 1, pageSize: 20 } }),
    );
    const body = await expectAuthOk(res, 200);
    expect(body).toHaveProperty("pagination");
    expect((body.pagination as { total: number }).total).toBe(1);
  });

  it("GET 200 returns a single user when ?user_id is present", async () => {
    vi.mocked(authService.getUserById).mockResolvedValue({ id: 3 } as never);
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
    vi.mocked(authService.updateUser).mockResolvedValue({ id: 4 } as never);
    const res = await userPatch(
      makeRequest("/api/auth/user", {
        method: "PATCH",
        token: tokenFor(manager),
        query: { id: 4, full_name: "Baru" },
        body: { full_name: "Baru" },
      }),
    );
    await expectAuthOk(res, 200);
    expect(vi.mocked(authService.updateUser)).toHaveBeenCalledWith(4, { full_name: "Baru" });
  });

  it("DELETE 200 removes the user", async () => {
    vi.mocked(authService.deleteUser).mockResolvedValue(undefined as never);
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
    vi.mocked(authService.listDirectory).mockResolvedValue({ rows: [{ id: 1, full_name: "A" }] as never, total: 1 });
    const res = await directoryGet(
      makeRequest("/api/auth/user/directory", { token: tokenFor(makeAdmin()), query: { role_name: "foreman" } }),
    );
    const body = await expectAuthOk(res, 200);
    expect(vi.mocked(authService.listDirectory)).toHaveBeenCalledWith({ roleName: "FOREMAN", page: 1, pageSize: 100 });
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
    vi.mocked(authService.getOverrides).mockResolvedValue([{ code: "lhp:read", effect: "ALLOW" }] as never);
    const res = await overridesGet(
      makeRequest("/api/auth/user/permission-overrides", { token: tokenFor(makeAdmin()), query: { user_id: 2 } }),
    );
    const body = await expectAuthOk(res, 200);
    expect(Array.isArray(body.data)).toBe(true);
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
    vi.mocked(authService.setOverrides).mockResolvedValue([{ code: "lhp:read", effect: "DENY" }] as never);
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
    expect(vi.mocked(authService.setOverrides)).toHaveBeenCalledWith(6, [{ code: "lhp:read", effect: "DENY" }]);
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
