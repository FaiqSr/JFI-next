import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/auth.service", () => ({
  listRoles: vi.fn(),
  createRole: vi.fn(),
  updateRole: vi.fn(),
  deleteRole: vi.fn(),
}));

import * as authService from "@/lib/auth/auth.service";
import { GET as roleGet, POST as rolePost, PATCH as rolePatch, DELETE as roleDelete } from "@/app/api/auth/role/route";
import { PERMISSIONS } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { makeAdmin, makeUser, tokenFor } from "../helpers/auth";
import { expectAuthError, expectAuthOk, expectForbidden, expectUnauthorized } from "../helpers/envelope";

const manager = makeUser({ id: 1, username: "rm", permissions: [PERMISSIONS.ROLES_MANAGE] });
const plain = makeUser({ id: 2, username: "plain", permissions: [] });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/auth/role", () => {
  it("401 without a token", async () => {
    await expectUnauthorized(await roleGet(makeRequest("/api/auth/role")), "auth");
  });

  it("200 only needs a valid Bearer (no roles:manage)", async () => {
    vi.mocked(authService.listRoles).mockResolvedValue({ rows: [{ id: 1, name: "ADMIN" }] as never, total: 1 });
    const res = await roleGet(makeRequest("/api/auth/role", { token: tokenFor(plain) }));
    const body = await expectAuthOk(res, 200);
    expect(body).toHaveProperty("pagination");
  });
});

describe("POST /api/auth/role", () => {
  it("403 without roles:manage", async () => {
    const res = await rolePost(
      makeRequest("/api/auth/role", { method: "POST", token: tokenFor(plain), body: { name: "FOREMAN" } }),
    );
    await expectForbidden(res, "auth");
  });

  it("400 on invalid name characters", async () => {
    const res = await rolePost(
      makeRequest("/api/auth/role", { method: "POST", token: tokenFor(manager), body: { name: "BAD NAME!" } }),
    );
    await expectAuthError(res, 400);
  });

  it("201 uppercases the role name", async () => {
    vi.mocked(authService.createRole).mockResolvedValue({ id: 9, name: "FOREMAN" } as never);
    const res = await rolePost(
      makeRequest("/api/auth/role", { method: "POST", token: tokenFor(manager), body: { name: "foreman" } }),
    );
    const body = await expectAuthOk<{ id: number }>(res, 201);
    expect(body.data.id).toBe(9);
    expect(vi.mocked(authService.createRole)).toHaveBeenCalledWith({ name: "FOREMAN" });
  });
});

describe("PATCH /api/auth/role", () => {
  it("400 when id is missing", async () => {
    const res = await rolePatch(
      makeRequest("/api/auth/role", { method: "PATCH", token: tokenFor(manager), body: { description: "x" } }),
    );
    await expectAuthError(res, 400);
  });

  it("200 updates", async () => {
    vi.mocked(authService.updateRole).mockResolvedValue({ id: 3 } as never);
    const res = await rolePatch(
      makeRequest("/api/auth/role", {
        method: "PATCH",
        token: tokenFor(manager),
        query: { id: 3 },
        body: { id: 3, description: "Foreman produksi" },
      }),
    );
    await expectAuthOk(res, 200);
    expect(vi.mocked(authService.updateRole)).toHaveBeenCalledWith(3, { description: "Foreman produksi" });
  });
});

describe("DELETE /api/auth/role", () => {
  it("403 without roles:manage", async () => {
    const res = await roleDelete(
      makeRequest("/api/auth/role", { method: "DELETE", token: tokenFor(plain), query: { id: 3 }, body: { id: 3 } }),
    );
    await expectForbidden(res, "auth");
  });

  it("200 deletes (admin bypass)", async () => {
    vi.mocked(authService.deleteRole).mockResolvedValue(undefined as never);
    const res = await roleDelete(
      makeRequest("/api/auth/role", { method: "DELETE", token: tokenFor(makeAdmin()), query: { id: 4 }, body: { id: 4 } }),
    );
    const body = await expectAuthOk(res, 200);
    expect(body.message).toBe("Role 4 deleted successfully");
  });
});
