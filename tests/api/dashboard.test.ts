import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/produksi/dashboard.service", () => ({
  getStats: vi.fn(),
  getAllData: vi.fn(),
}));

import * as dashboardService from "@/lib/produksi/dashboard.service";
import { GET as statsGet } from "@/app/api/cs/produksi/dashboard/stats/route";
import { GET as allDataGet } from "@/app/api/cs/produksi/dashboard/all-data/route";
import { PERMISSIONS } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { areaUser, makeAdmin, makeUser, tokenFor } from "../helpers/auth";
import { expectCsError, expectCsOk } from "../helpers/envelope";

beforeEach(() => {
  vi.clearAllMocks();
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
    vi.mocked(dashboardService.getStats).mockResolvedValue({ moduleCounts: {} } as never);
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
    vi.mocked(dashboardService.getStats).mockResolvedValue({} as never);
    const seUser = makeUser({ id: 5, permissions: [PERMISSIONS.DASHBOARD_ACCESS, "production:se:read"] });

    await statsGet(makeRequest("/api/cs/produksi/dashboard/stats", { token: tokenFor(seUser) }));

    expect(vi.mocked(dashboardService.getStats)).toHaveBeenCalledWith(
      expect.objectContaining({ module: "SE" }),
    );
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
    vi.mocked(dashboardService.getAllData).mockResolvedValue({
      data: { ring1: { rows: [{ id: 1 }], total: 1 } },
      pagination: { page: 1, pageSize: 15, total: 1, totalPages: 1 },
      totals: { ring1: 1 },
    } as never);

    const res = await allDataGet(
      makeRequest("/api/cs/produksi/dashboard/all-data", { token: tokenFor(makeAdmin()) }),
    );
    const body = await expectCsOk<{ data: Record<string, unknown>; totals: unknown }>(res, 200);
    expect(body.data.ring1).toEqual([{ id: 1 }]);
    expect(body).toHaveProperty("totals");
    expect(body).toHaveProperty("pagination");
  });

  it("accepts the legacy ring1 alias", async () => {
    vi.mocked(dashboardService.getAllData).mockResolvedValue({
      data: {},
      pagination: { page: 1, pageSize: 15, total: 0, totalPages: 1 },
      totals: {},
    } as never);

    const res = await allDataGet(
      makeRequest("/api/cs/produksi/dashboard/all-data", {
        token: tokenFor(makeAdmin()),
        query: { module: "ring1" },
      }),
    );
    await expectCsOk(res, 200);
    expect(vi.mocked(dashboardService.getAllData)).toHaveBeenCalledWith(
      expect.objectContaining({ module: "RING_1" }),
    );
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
