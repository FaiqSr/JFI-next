import { beforeEach, describe, expect, it, vi } from "vitest";

// Dashboard logic is now inline in the routes and calls the Prisma delegates
// directly, so we mock the delegate registry instead of a service module.
const fakeDelegate = {
  count: vi.fn().mockResolvedValue(0),
  findMany: vi.fn().mockResolvedValue([]),
  aggregate: vi.fn().mockResolvedValue({ _count: { _all: 0 }, _sum: {} }),
  groupBy: vi.fn().mockResolvedValue([]),
};

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn(), count: vi.fn() },
  },
}));

vi.mock("@/lib/prisma-delegates", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/prisma-delegates")>();
  return {
    ...actual,
    moduleDelegate: vi.fn(() => ({
      config: { key: "se", hasStops: true, hasProductName: false },
      delegate: fakeDelegate,
      fgField: "finishGoodFg",
      rejectField: "reject",
      searchFields: [],
    })),
  };
});

import { GET as statsGet } from "@/app/api/cs/produksi/dashboard/stats/route";
import { GET as allDataGet } from "@/app/api/cs/produksi/dashboard/all-data/route";
import { PERMISSIONS } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { areaUser, makeAdmin, makeUser, tokenFor } from "../helpers/auth";
import { expectCsError, expectCsOk } from "../helpers/envelope";

beforeEach(() => {
  vi.clearAllMocks();
  fakeDelegate.count.mockResolvedValue(0);
  fakeDelegate.findMany.mockResolvedValue([]);
  fakeDelegate.aggregate.mockResolvedValue({ _count: { _all: 0 }, _sum: {} });
  fakeDelegate.groupBy.mockResolvedValue([]);
});

describe("GET /api/cs/produksi/dashboard/stats", () => {
  it("401 without a token", async () => {
    await expectCsError(await statsGet(makeRequest("/api/cs/produksi/dashboard/stats")), 401);
  });

  it("403 without dashboard:access", async () => {
    const res = await statsGet(
      makeRequest("/api/cs/produksi/dashboard/stats", { token: tokenFor(makeUser()) }),
    );
    await expectCsError(res, 403);
  });

  it("200 flat { data } for an admin", async () => {
    const res = await statsGet(
      makeRequest("/api/cs/produksi/dashboard/stats", { token: tokenFor(makeAdmin()) }),
    );
    const body = await expectCsOk<{ data: unknown }>(res, 200);
    expect(body).toHaveProperty("data");
  });

  it("400 when the module param is unknown", async () => {
    const res = await statsGet(
      makeRequest("/api/cs/produksi/dashboard/stats", {
        token: tokenFor(makeAdmin()),
        query: { module: "NOPE" },
      }),
    );
    await expectCsError(res, 400);
  });

  it("400 on an invalid date filter", async () => {
    const res = await statsGet(
      makeRequest("/api/cs/produksi/dashboard/stats", {
        token: tokenFor(makeAdmin()),
        query: { dateFrom: "bad" },
      }),
    );
    await expectCsError(res, 400);
  });

  it("pins a single-area caller to their own area", async () => {
    const seUser = makeUser({ id: 5, permissions: [PERMISSIONS.DASHBOARD_ACCESS, "production:se:read"] });

    const res = await statsGet(makeRequest("/api/cs/produksi/dashboard/stats", { token: tokenFor(seUser) }));
    await expectCsOk(res, 200);
  });

  it("403 when a single-area caller asks for a different area", async () => {
    const seUser = makeUser({ id: 5, permissions: [PERMISSIONS.DASHBOARD_ACCESS, "production:se:read"] });
    const res = await statsGet(
      makeRequest("/api/cs/produksi/dashboard/stats", {
        token: tokenFor(seUser),
        query: { module: "RING_1" },
      }),
    );
    await expectCsError(res, 403);
  });
});

describe("GET /api/cs/produksi/dashboard/all-data", () => {
  it("401 without a token", async () => {
    await expectCsError(await allDataGet(makeRequest("/api/cs/produksi/dashboard/all-data")), 401);
  });

  it("403 without dashboard:access", async () => {
    const res = await allDataGet(
      makeRequest("/api/cs/produksi/dashboard/all-data", { token: tokenFor(makeUser()) }),
    );
    await expectCsError(res, 403);
  });

  it("200 flattens rows and includes totals + pagination", async () => {
    fakeDelegate.findMany.mockResolvedValue([{ id: 1, operator: { fullName: "A" } }]);

    const res = await allDataGet(
      makeRequest("/api/cs/produksi/dashboard/all-data", { token: tokenFor(makeAdmin()) }),
    );
    const body = await expectCsOk<{ data: Record<string, unknown>; totals: unknown }>(res, 200);
    const ring1 = body.data.ring1 as Record<string, unknown>[];
    expect(ring1[0]).toHaveProperty("id", 1);
    expect(ring1[0]).toHaveProperty("namaOperator");
    expect(body).toHaveProperty("totals");
    expect(body).toHaveProperty("pagination");
  });

  it("accepts the legacy ring1 alias", async () => {
    const res = await allDataGet(
      makeRequest("/api/cs/produksi/dashboard/all-data", {
        token: tokenFor(makeAdmin()),
        query: { module: "ring1" },
      }),
    );
    await expectCsOk(res, 200);
  });

  it("400 on an unknown module", async () => {
    const res = await allDataGet(
      makeRequest("/api/cs/produksi/dashboard/all-data", {
        token: tokenFor(makeAdmin()),
        query: { module: "bogus" },
      }),
    );
    await expectCsError(res, 400);
  });

  it("403 when a scoped caller requests another area", async () => {
    const seUser = areaUser("SE", ["read"], { permissions: [PERMISSIONS.DASHBOARD_ACCESS, "production:se:read"] });
    const res = await allDataGet(
      makeRequest("/api/cs/produksi/dashboard/all-data", {
        token: tokenFor(seUser),
        query: { module: "GNM" },
      }),
    );
    await expectCsError(res, 403);
  });
});
