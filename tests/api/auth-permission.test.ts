import { beforeEach, describe, expect, it, vi } from "vitest";

// The permission routes now call the repo directly; mock the data access.
vi.mock("@/lib/auth/auth.repo", () => ({
  listPermissions: vi.fn(),
  replaceRolePermissions: vi.fn(),
  findRoleById: vi.fn(),
}));

import * as repo from "@/lib/auth/auth.repo";
import { GET as permGet } from "@/app/api/auth/permission/route";
import { PUT as rolePermPut } from "@/app/api/auth/permission/role/route";
import { PERMISSIONS } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { makeAdmin, makeUser, tokenFor } from "../helpers/auth";
import { expectAuthError, expectAuthOk, expectForbidden, expectUnauthorized } from "../helpers/envelope";

const manager = makeUser({ id: 1, username: "pm", permissions: [PERMISSIONS.ROLES_MANAGE] });
const plain = makeUser({ id: 2, username: "plain", permissions: [] });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/auth/permission", () => {
  it("401 without a token", async () => {
    await expectUnauthorized(await permGet(makeRequest("/api/auth/permission")), "auth");
  });

  it("200 returns the permission catalog (Bearer only)", async () => {
    vi.mocked(repo.listPermissions).mockResolvedValue([
      { id: 1, code: "lhp:read", description: null, created_at: "", updated_at: "" },
    ]);
    const res = await permGet(makeRequest("/api/auth/permission", { token: tokenFor(plain) }));
    const body = await expectAuthOk(res, 200);
    expect(Array.isArray(body.data)).toBe(true);
  });
});

describe("PUT /api/auth/permission/role", () => {
  it("403 without roles:manage", async () => {
    const res = await rolePermPut(
      makeRequest("/api/auth/permission/role", {
        method: "PUT",
        token: tokenFor(plain),
        query: { id: 2 },
        body: { permissions: ["lhp:read"] },
      }),
    );
    await expectForbidden(res, "auth");
  });

  it("400 when id is missing", async () => {
    const res = await rolePermPut(
      makeRequest("/api/auth/permission/role", {
        method: "PUT",
        token: tokenFor(manager),
        body: { permissions: ["lhp:read"] },
      }),
    );
    await expectAuthError(res, 400);
  });

  it("400 when permissions is not an array", async () => {
    const res = await rolePermPut(
      makeRequest("/api/auth/permission/role", {
        method: "PUT",
        token: tokenFor(manager),
        query: { id: 2 },
        body: { permissions: "lhp:read" },
      }),
    );
    await expectAuthError(res, 400);
  });

  it("200 replaces the role permissions", async () => {
    vi.mocked(repo.findRoleById).mockResolvedValue({ id: 2, name: "FOREMAN", description: null, created_at: "", updated_at: "" });
    vi.mocked(repo.listPermissions).mockResolvedValue([
      { id: 1, code: "lhp:read", description: null, created_at: "", updated_at: "" },
    ]);
    const res = await rolePermPut(
      makeRequest("/api/auth/permission/role", {
        method: "PUT",
        token: tokenFor(makeAdmin()),
        query: { id: 2 },
        body: { permissions: ["lhp:read"] },
      }),
    );
    const body = await expectAuthOk(res, 200);
    expect(body.message).toBe("Role permissions updated successfully");
    expect(vi.mocked(repo.replaceRolePermissions)).toHaveBeenCalledWith(2, ["lhp:read"]);
  });
});
