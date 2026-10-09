import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/auth.service", () => ({
  login: vi.fn(),
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
  deleteSelf: vi.fn(),
  refreshAccessToken: vi.fn(),
}));

import * as authService from "@/lib/auth/auth.service";
import { POST as loginPost } from "@/app/api/auth/user/login/route";
import { GET as nowGet, PATCH as nowPatch, DELETE as nowDelete } from "@/app/api/auth/user/now/route";
import { POST as refreshPost } from "@/app/api/auth/user/now/refresh/route";
import { makeRequest } from "../helpers/request";
import { makeUser, tokenFor } from "../helpers/auth";
import { expectAuthError, expectAuthOk } from "../helpers/envelope";

const mockLogin = vi.mocked(authService.login);
const mockGetProfile = vi.mocked(authService.getProfile);
const mockUpdateProfile = vi.mocked(authService.updateProfile);
const mockDeleteSelf = vi.mocked(authService.deleteSelf);
const mockRefresh = vi.mocked(authService.refreshAccessToken);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/auth/user/login", () => {
  it("200 with tokens on valid credentials", async () => {
    mockLogin.mockResolvedValue({
      accessToken: "access.jwt",
      refreshToken: "refresh.jwt",
    } as never);

    const res = await loginPost(
      makeRequest("/api/auth/user/login", { method: "POST", body: { username: "admin", password: "admin12345" } }),
    );

    const body = await expectAuthOk<{ accessToken: string }>(res, 200);
    expect(body.data.accessToken).toBe("access.jwt");
    expect(mockLogin).toHaveBeenCalledWith("admin", "admin12345");
  });

  it("400 with the auth error envelope (has `status`) on schema violation", async () => {
    const res = await loginPost(
      makeRequest("/api/auth/user/login", { method: "POST", body: { username: "" } }),
    );
    const body = await expectAuthError(res, 400);
    expect(body).toHaveProperty("errors");
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it("401 when the service rejects the credentials", async () => {
    const { AppError } = await import("@/lib/http");
    mockLogin.mockRejectedValue(new AppError("Invalid username or password", 401));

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
    const user = makeUser({ id: 7 });
    mockGetProfile.mockResolvedValue({ id: 7, username: "tester" } as never);

    const res = await nowGet(
      makeRequest("/api/auth/user/now", { token: tokenFor(user) }),
    );

    const body = await expectAuthOk<{ id: number }>(res, 200);
    expect(body.data.id).toBe(7);
    expect(mockGetProfile).toHaveBeenCalledWith(7);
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
    const user = makeUser({ id: 3 });
    mockUpdateProfile.mockResolvedValue({ id: 3 } as never);

    const res = await nowPatch(
      makeRequest("/api/auth/user/now", {
        method: "PATCH",
        token: tokenFor(user),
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

  it("200 and calls the service with the caller id", async () => {
    const user = makeUser({ id: 12 });
    mockDeleteSelf.mockResolvedValue(undefined as never);

    const res = await nowDelete(
      makeRequest("/api/auth/user/now", { method: "DELETE", token: tokenFor(user) }),
    );

    await expectAuthOk(res, 200);
    expect(mockDeleteSelf).toHaveBeenCalledWith(12);
  });
});

describe("POST /api/auth/user/now/refresh", () => {
  it("400 when refreshToken is missing", async () => {
    const res = await refreshPost(
      makeRequest("/api/auth/user/now/refresh", { method: "POST", body: {} }),
    );
    await expectAuthError(res, 400);
  });

  it("200 with a new token pair", async () => {
    mockRefresh.mockResolvedValue({ accessToken: "new.access" } as never);

    const res = await refreshPost(
      makeRequest("/api/auth/user/now/refresh", {
        method: "POST",
        body: { refreshToken: "old.refresh" },
      }),
    );

    const body = await expectAuthOk<{ accessToken: string }>(res, 200);
    expect(body.data.accessToken).toBe("new.access");
  });
});
