import { beforeEach, describe, expect, it, vi } from "vitest";

// Keep `moduleBySlugOrThrow` real — the route factory resolves it at import time.
vi.mock("@/lib/produksi/produksi.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/produksi/produksi.service")>();
  return { ...actual, recentHistory: vi.fn() };
});

import * as produksiService from "@/lib/produksi/produksi.service";
import { GET as recentGet } from "@/app/api/cs/produksi/recent-history/me/route";
import { makeRequest } from "../helpers/request";
import { makeUser, tokenFor } from "../helpers/auth";
import { expectCsError, expectCsOk } from "../helpers/envelope";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/cs/produksi/recent-history/me", () => {
  it("401 without a token", async () => {
    await expectCsError(await recentGet(makeRequest("/api/cs/produksi/recent-history/me")), 401);
  });

  it("200 returns the caller's recent history (no permission beyond auth)", async () => {
    const user = makeUser({ id: 21, permissions: [] });
    vi.mocked(produksiService.recentHistory).mockResolvedValue({
      data: [{ id: 1 }] as never,
      pagination: { page: 1, pageSize: 15, total: 1, totalPages: 1 },
    });

    const res = await recentGet(
      makeRequest("/api/cs/produksi/recent-history/me", { token: tokenFor(user) }),
    );

    const body = await expectCsOk<{ data: unknown[]; pagination: unknown }>(res, 200);
    expect(body).toHaveProperty("data");
    expect(body).toHaveProperty("pagination");
    expect(vi.mocked(produksiService.recentHistory)).toHaveBeenCalledWith(
      21,
      expect.objectContaining({ page: 1, pageSize: 15 }),
    );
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
