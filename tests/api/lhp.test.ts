import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/lhp/lhp.service", () => ({
  buildLhp: vi.fn(),
  buildLhpExport: vi.fn(),
}));

import * as lhpService from "@/lib/lhp/lhp.service";
import { GET as lhpGet } from "@/app/api/cs/produksi/lhp/route";
import { GET as lhpExportGet } from "@/app/api/cs/produksi/lhp/export/route";
import { PERMISSIONS } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { makeAdmin, makeUser, tokenFor } from "../helpers/auth";
import { expectCsError, expectCsOk } from "../helpers/envelope";

const lhpReader = makeUser({ id: 1, permissions: [PERMISSIONS.LHP_READ] });
const plain = makeUser({ id: 2, permissions: [] });

beforeEach(() => {
  vi.clearAllMocks();
});

/** A fully-shaped LhpSummary (the route passes it through untouched). */
function emptySummary(total: number) {
  return {
    total,
    matched: 0,
    fallback: 0,
    ambiguous: 0,
    unmatched: 0,
    totalQty: 0,
    totalStop: 0,
    totalJamProduksi: 0,
    avgEff: 0,
  };
}

describe("GET /api/cs/produksi/lhp", () => {
  it("401 without a token", async () => {
    await expectCsError(await lhpGet(makeRequest("/api/cs/produksi/lhp", { query: { area: "SE" } })), 401);
  });

  it("403 without lhp:read", async () => {
    const res = await lhpGet(
      makeRequest("/api/cs/produksi/lhp", { token: tokenFor(plain), query: { area: "SE" } }),
    );
    await expectCsError(res, 403);
  });

  it("400 when area is missing", async () => {
    const res = await lhpGet(makeRequest("/api/cs/produksi/lhp", { token: tokenFor(lhpReader) }));
    await expectCsError(res, 400);
  });

  it("400 when area is DJG/GNM (not an LHP area)", async () => {
    const res = await lhpGet(
      makeRequest("/api/cs/produksi/lhp", { token: tokenFor(makeAdmin()), query: { area: "DJG" } }),
    );
    await expectCsError(res, 400);
  });

  it("200 returns data, summary and pagination", async () => {
    vi.mocked(lhpService.buildLhp).mockResolvedValue({
      data: [{ id: 1 }] as never,
      summary: emptySummary(1),
      summaryCapped: false,
      truncated: false,
      pagination: { page: 1, pageSize: 15, total: 1, totalPages: 1 },
    });

    const res = await lhpGet(
      makeRequest("/api/cs/produksi/lhp", { token: tokenFor(lhpReader), query: { area: "SE" } }),
    );

    const body = await expectCsOk<{ data: unknown[]; summary: unknown }>(res, 200);
    expect(body).toHaveProperty("data");
    expect(body).toHaveProperty("summary");
    expect(vi.mocked(lhpService.buildLhp)).toHaveBeenCalledWith(
      expect.objectContaining({ area: "SE" }),
      { page: 1, pageSize: 15 },
    );
  });

  it("403 when a single-area caller requests another area", async () => {
    const seUser = makeUser({ id: 3, permissions: [PERMISSIONS.LHP_READ, "production:se:read"] });
    const res = await lhpGet(
      makeRequest("/api/cs/produksi/lhp", { token: tokenFor(seUser), query: { area: "RING_1" } }),
    );
    await expectCsError(res, 403);
  });
});

describe("GET /api/cs/produksi/lhp/export", () => {
  it("403 without lhp:read", async () => {
    const res = await lhpExportGet(
      makeRequest("/api/cs/produksi/lhp/export", { token: tokenFor(plain), query: { area: "SE" } }),
    );
    await expectCsError(res, 403);
  });

  it("400 when area is missing", async () => {
    const res = await lhpExportGet(
      makeRequest("/api/cs/produksi/lhp/export", { token: tokenFor(lhpReader) }),
    );
    await expectCsError(res, 400);
  });

  it("200 returns the flat export payload", async () => {
    vi.mocked(lhpService.buildLhpExport).mockResolvedValue({
      data: [{ id: 1 }] as never,
      summary: emptySummary(1),
      truncated: true,
    });

    const res = await lhpExportGet(
      makeRequest("/api/cs/produksi/lhp/export", { token: tokenFor(makeAdmin()), query: { area: "RING_2" } }),
    );

    const body = await expectCsOk<{ data: unknown[]; truncated: boolean }>(res, 200);
    expect(body.truncated).toBe(true);
    expect(vi.mocked(lhpService.buildLhpExport)).toHaveBeenCalledWith(
      expect.objectContaining({ area: "RING_2" }),
    );
  });
});
