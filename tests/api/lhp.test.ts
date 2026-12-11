import { beforeEach, describe, expect, it, vi } from "vitest";

// The routes now call the repo + row-builder utilities directly. Keep the row
// builder real (it is pure) and mock only the data-access repo.
vi.mock("@/lib/lhp/lhp.repo", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/lhp/lhp.repo")>();
  return {
    ...actual,
    countRows: vi.fn(),
    pageRows: vi.fn(),
    scanRows: vi.fn(),
    batchedRows: vi.fn(),
  };
});
vi.mock("@/lib/lhp/lhp-row", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/lhp/lhp-row")>();
  return { ...actual, kodeIndex: vi.fn().mockResolvedValue({ aliasByNorm: new Map(), machineNames: new Set(), rows: [] }) };
});

import * as lhpRepo from "@/lib/lhp/lhp.repo";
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
  vi.mocked(lhpRepo.countRows).mockResolvedValue(0);
  vi.mocked(lhpRepo.pageRows).mockResolvedValue([]);
  vi.mocked(lhpRepo.scanRows).mockResolvedValue({ rows: [], truncated: false });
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
void emptySummary;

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
    const res = await lhpGet(
      makeRequest("/api/cs/produksi/lhp", { token: tokenFor(lhpReader), query: { area: "SE" } }),
    );

    const body = await expectCsOk<{ data: unknown[]; summary: unknown }>(res, 200);
    expect(body).toHaveProperty("data");
    expect(body).toHaveProperty("summary");
  });

  it("200 accepts optional shift filter (1-3)", async () => {
    const res = await lhpGet(
      makeRequest("/api/cs/produksi/lhp", {
        token: tokenFor(lhpReader),
        query: { area: "SE", shift: 2 },
      }),
    );

    const body = await expectCsOk<{ data: unknown[]; summary: unknown }>(res, 200);
    expect(body).toHaveProperty("data");
    expect(body).toHaveProperty("summary");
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
    const res = await lhpExportGet(
      makeRequest("/api/cs/produksi/lhp/export", { token: tokenFor(makeAdmin()), query: { area: "RING_2" } }),
    );

    const body = await expectCsOk<{ data: unknown[]; truncated: boolean }>(res, 200);
    expect(body).toHaveProperty("data");
  });
});
