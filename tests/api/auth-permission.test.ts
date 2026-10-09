import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/auth.service", () => ({
  listPermissions: vi.fn(),
  setRolePermissions: vi.fn(),
}));

import * as authService from "@/lib/auth/auth.service";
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
    vi.mocked(authService.listPermissions).mockResolvedValue([{ id: 1, code: "lhp:read" }] as never);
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
    vi.mocked(authService.setRolePermissions).mockResolvedValue(["lhp:read"] as never);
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
    expect(vi.mocked(authService.setRolePermissions)).toHaveBeenCalledWith(2, ["lhp:read"]);
  });
});
