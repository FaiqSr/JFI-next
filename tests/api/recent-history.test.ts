import { beforeEach, describe, expect, it, vi } from "vitest";

// The route now calls the production repo directly; mock only the data access.
vi.mock("@/lib/produksi/produksi.repo", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/produksi/produksi.repo")>();
  return { ...actual, listEntries: vi.fn() };
});

import * as produksiRepo from "@/lib/produksi/produksi.repo";
import { GET as recentGet } from "@/app/api/cs/produksi/recent-history/me/route";
import { makeRequest } from "../helpers/request";
import { makeUser, tokenFor } from "../helpers/auth";
import { expectCsError, expectCsOk } from "../helpers/envelope";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(produksiRepo.listEntries).mockResolvedValue({ rows: [], total: 0 });
});

describe("GET /api/cs/produksi/recent-history/me", () => {
  it("401 without a token", async () => {
    await expectCsError(await recentGet(makeRequest("/api/cs/produksi/recent-history/me")), 401);
  });

  it("200 returns the caller's recent history (no permission beyond auth)", async () => {
    const user = makeUser({ id: 21, permissions: [] });

    const res = await recentGet(
      makeRequest("/api/cs/produksi/recent-history/me", { token: tokenFor(user) }),
    );

    const body = await expectCsOk<{ data: unknown[]; pagination: unknown }>(res, 200);
    expect(body).toHaveProperty("data");
    expect(body).toHaveProperty("pagination");
  });

  it("400 on an invalid date filter", async () => {
    const user = makeUser({ id: 21 });
    const res = await recentGet(
      makeRequest("/api/cs/produksi/recent-history/me", {
        token: tokenFor(user),
        query: { dateFrom: "13/40/2026" },
      }),
    );
    await expectCsError(res, 400);
  });
});
