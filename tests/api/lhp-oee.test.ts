import { beforeEach, describe, expect, it, vi } from "vitest";

// The route drives the repo + the pure flat-row builder. Keep the builder real
// (it is pure) and mock only the data-access repo.
vi.mock("@/lib/lhp/lhp.repo", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/lhp/lhp.repo")>();
  return {
    ...actual,
    batchedRows: vi.fn(),
    countRows: vi.fn(),
    pageRows: vi.fn(),
    scanRows: vi.fn(),
  };
});

// `buildFlat` needs a KODE index; mock the builder directly so no DB/master
// table is touched and an empty (unmatched) index is returned.
vi.mock("@/lib/lhp/lhp-row", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/lhp/lhp-row")>();
  return {
    ...actual,
    kodeIndexForArea: vi.fn().mockResolvedValue({ aliasByNorm: new Map(), machineNames: new Set(), rows: [] }),
  };
});

import * as lhpRepo from "@/lib/lhp/lhp.repo";
import * as lhpRow from "@/lib/lhp/lhp-row";
import { GET as oeeGet } from "@/app/api/cs/produksi/lhp/oee/route";
import { OEE_LOADING_MINUTES, PERMISSIONS } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { makeAdmin, makeUser, tokenFor } from "../helpers/auth";
import { expectCsError, expectCsOk } from "../helpers/envelope";

const lhpReader = makeUser({ id: 1, permissions: [PERMISSIONS.LHP_READ] });
const plain = makeUser({ id: 2, permissions: [] });

/** A source row shaped the way the repo returns it (snake_case). */
function sourceRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    job_description: "MESIN A",
    product_name: null,
    size: null,
    time_start: "08:00",
    time_end: "16:00",
    finish_good_fg: 100,
    reject: 5,
    ganti_order_a: 10,
    repair_b: 5,
    material_tunggu_c: 0,
    operator_d: 0,
    maintenance_e: 20,
    checking_f: 0,
    shift: 1,
    operator_id: 1,
    operator_full_name: "Budi",
    created_at: new Date("2026-10-01T01:00:00Z"),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  // `restoreMocks` clears factory-provided implementations, so re-seed the
  // KODE-index builder (an empty index keeps rows UNMATCHED without a DB).
  vi.mocked(lhpRow.kodeIndexForArea).mockResolvedValue({
    aliasByNorm: new Map(),
    machineNames: new Set(),
    rows: [],
    rowsByMachine: new Map(),
  });
  vi.mocked(lhpRepo.batchedRows).mockResolvedValue([]);
});

describe("GET /api/cs/produksi/lhp/oee", () => {
  it("401 without a token", async () => {
    await expectCsError(
      await oeeGet(makeRequest("/api/cs/produksi/lhp/oee", { query: { area: "SE", month: "2026-10" } })),
      401,
    );
  });

  it("403 without lhp:read", async () => {
    const res = await oeeGet(
      makeRequest("/api/cs/produksi/lhp/oee", {
        token: tokenFor(plain),
        query: { area: "SE", month: "2026-10" },
      }),
    );
    await expectCsError(res, 403);
  });

  it("400 when area is missing", async () => {
    const res = await oeeGet(
      makeRequest("/api/cs/produksi/lhp/oee", { token: tokenFor(lhpReader), query: { month: "2026-10" } }),
    );
    await expectCsError(res, 400);
  });

  it("400 when area is DJG (not an LHP area)", async () => {
    const res = await oeeGet(
      makeRequest("/api/cs/produksi/lhp/oee", {
        token: tokenFor(makeAdmin()),
        query: { area: "DJG", month: "2026-10" },
      }),
    );
    await expectCsError(res, 400);
  });

  it("400 when no period is provided", async () => {
    const res = await oeeGet(
      makeRequest("/api/cs/produksi/lhp/oee", { token: tokenFor(lhpReader), query: { area: "SE" } }),
    );
    await expectCsError(res, 400);
  });

  it("400 when month is malformed", async () => {
    const res = await oeeGet(
      makeRequest("/api/cs/produksi/lhp/oee", {
        token: tokenFor(lhpReader),
        query: { area: "SE", month: "2026/10" },
      }),
    );
    await expectCsError(res, 400);
  });

  it("400 when month is combined with a date range", async () => {
    const res = await oeeGet(
      makeRequest("/api/cs/produksi/lhp/oee", {
        token: tokenFor(lhpReader),
        query: { area: "SE", month: "2026-10", dateFrom: "2026-10-01", dateTo: "2026-10-31" },
      }),
    );
    await expectCsError(res, 400);
  });

  it("403 when a single-area caller requests another area", async () => {
    const seUser = makeUser({ id: 3, permissions: [PERMISSIONS.LHP_READ, "production:se:read"] });
    const res = await oeeGet(
      makeRequest("/api/cs/produksi/lhp/oee", {
        token: tokenFor(seUser),
        query: { area: "RING_1", month: "2026-10" },
      }),
    );
    await expectCsError(res, 403);
  });

  it("200 with a flat CS envelope: data, summary, period and metadata", async () => {
    vi.mocked(lhpRepo.batchedRows).mockResolvedValue([sourceRow()]);

    const res = await oeeGet(
      makeRequest("/api/cs/produksi/lhp/oee", {
        token: tokenFor(lhpReader),
        query: { area: "SE", month: "2026-10" },
      }),
    );

    const body = await expectCsOk<{
      data: unknown[];
      summary: {
        loadingTime: number;
        availability: number;
        performance: number;
        quality: number;
        oee: number;
      };
      period: { month: string | null; dateFrom: string | null; dateTo: string | null };
      unit: string;
      loadingMinutesPerShift: number;
      warnings: unknown[];
    }>(res, 200);

    expect(body).toHaveProperty("data");
    expect(body.period.month).toBe("2026-10");
    expect(body.period.dateFrom).toBe("2026-10-01");
    expect(body.period.dateTo).toBe("2026-10-31");
    expect(body.unit).toBe("minutes");
    expect(body.loadingMinutesPerShift).toBe(OEE_LOADING_MINUTES);
    // Loading Time = 455 − preventive (E = 20).
    expect(body.summary.loadingTime).toBe(OEE_LOADING_MINUTES - 20);
    // The mocked master yields no ST, so Quality/Performance stay well-defined
    // percentages rather than NaN.
    expect(body.summary.quality).toBeCloseTo(((100 - 5) / 100) * 100, 6);
    expect(Number.isFinite(body.summary.availability)).toBe(true);
    expect(Number.isFinite(body.summary.performance)).toBe(true);
    expect(Number.isFinite(body.summary.oee)).toBe(true);
  });

  it("200 accepts an explicit date range (tahunan)", async () => {
    vi.mocked(lhpRepo.batchedRows).mockResolvedValue([]);

    const res = await oeeGet(
      makeRequest("/api/cs/produksi/lhp/oee", {
        token: tokenFor(lhpReader),
        query: { area: "SE", dateFrom: "2026-01-01", dateTo: "2026-12-31" },
      }),
    );

    const body = await expectCsOk<{ data: unknown[]; summary: { oee: number } }>(res, 200);
    expect(body.data).toEqual([]);
    expect(body.summary.oee).toBe(0);
  });

  it("200 with area=ALL aggregates every LHP area for admin", async () => {
    vi.mocked(lhpRepo.batchedRows).mockResolvedValue([sourceRow()]);

    const res = await oeeGet(
      makeRequest("/api/cs/produksi/lhp/oee", {
        token: tokenFor(makeAdmin()),
        query: { area: "ALL", month: "2026-10" },
      }),
    );

    const body = await expectCsOk<{ area: string | null; areas: string[]; data: unknown[] }>(res, 200);
    expect(body.area).toBeNull();
    expect(body.areas).toEqual(["RING_1", "RING_2", "RING_3", "SE"]);
    // One batched read per aggregated area (4 areas merged).
    expect(vi.mocked(lhpRepo.batchedRows)).toHaveBeenCalledTimes(4);
  });

  it("200 with area=ALL narrows to the areas a scoped caller holds", async () => {
    vi.mocked(lhpRepo.batchedRows).mockResolvedValue([sourceRow()]);
    const seUser = makeUser({
      id: 5,
      permissions: [PERMISSIONS.LHP_READ, "production:se:read", "production:ring-1:read"],
    });

    const res = await oeeGet(
      makeRequest("/api/cs/produksi/lhp/oee", {
        token: tokenFor(seUser),
        query: { area: "ALL", month: "2026-10" },
      }),
    );

    const body = await expectCsOk<{ areas: string[] }>(res, 200);
    expect(body.areas).toEqual(["RING_1", "SE"]);
    expect(vi.mocked(lhpRepo.batchedRows)).toHaveBeenCalledTimes(2);
  });
});
