import { beforeEach, describe, expect, it, vi } from "vitest";

// The efficiency routes now build the report inline; mock the flat-row builder
// (the only data-access entry point) so the routes produce a deterministic body.
vi.mock("@/lib/lhp/efficiency-report", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/lhp/efficiency-report")>();
  return {
    ...actual,
    buildFlat: vi.fn(),
  };
});

import * as report from "@/lib/lhp/efficiency-report";
import { GET as dailyGet } from "@/app/api/cs/produksi/lhp/efficiency/daily/route";
import { GET as entitiesGet } from "@/app/api/cs/produksi/lhp/efficiency/entities/route";
import { GET as recapGet } from "@/app/api/cs/produksi/lhp/efficiency/recap/route";
import { PERMISSIONS } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { makeAdmin, makeUser, tokenFor } from "../helpers/auth";
import { expectCsError, expectCsOk } from "../helpers/envelope";

const plain = makeUser({ id: 2, permissions: [] });

/**
 * Each view has its own required-query contract (see `parseEfficiencyQuery`):
 *  - entities / daily: needs `month` OR both `dateFrom` + `dateTo`
 *  - daily: also needs `entityKey` matching the entity
 *  - recap: requires `month`
 */
const VIEWS = [
  { name: "daily", get: dailyGet, valid: { area: "SE", entity: "operator", month: "2026-09", entityKey: "operator:id:1" } },
  { name: "entities", get: entitiesGet, valid: { area: "SE", entity: "machine", month: "2026-09" } },
  { name: "recap", get: recapGet, valid: { area: "SE", entity: "machine", month: "2026-09" } },
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(report.buildFlat).mockResolvedValue({
    flat: [],
    warnings: new Set<string>(),
    complete: true,
    sourceCount: 0,
  });
});

describe.each(VIEWS)("GET /api/cs/produksi/lhp/efficiency/$name", ({ name, get, valid }) => {
  const base = `/api/cs/produksi/lhp/efficiency/${name}`;

  it("401 without a token", async () => {
    const res = await get(makeRequest(base, { query: valid }));
    await expectCsError(res, 401);
  });

  it("403 without lhp:read", async () => {
    const res = await get(makeRequest(base, { token: tokenFor(plain), query: valid }));
    await expectCsError(res, 403);
  });

  it("400 when area or entity is missing", async () => {
    const res = await get(makeRequest(base, { token: tokenFor(makeAdmin()) }));
    await expectCsError(res, 400);
  });

  it("400 on an invalid entity value", async () => {
    const res = await get(
      makeRequest(base, { token: tokenFor(makeAdmin()), query: { ...valid, entity: "robot" } }),
    );
    await expectCsError(res, 400);
  });

  it("200 returns the report body for a valid query", async () => {
    const res = await get(makeRequest(base, { token: tokenFor(makeAdmin()), query: valid }));
    const body = await expectCsOk<{ unit: string; pagination: unknown }>(res, 200);
    expect(body.unit).toBe("minutes");
    expect(body).toHaveProperty("pagination");
  });

  it("403 when a single-area caller requests another area", async () => {
    const seUser = makeUser({ id: 3, permissions: [PERMISSIONS.LHP_READ, "production:se:read"] });
    const res = await get(
      makeRequest(base, { token: tokenFor(seUser), query: { ...valid, area: "RING_1" } }),
    );
    await expectCsError(res, 403);
  });
});

describe("view-specific query rules", () => {
  it("recap 400 without month", async () => {
    const res = await recapGet(
      makeRequest("/api/cs/produksi/lhp/efficiency/recap", {
        token: tokenFor(makeAdmin()),
        query: { area: "SE", entity: "machine" },
      }),
    );
    await expectCsError(res, 400);
  });

  it("daily 400 without entityKey", async () => {
    const res = await dailyGet(
      makeRequest("/api/cs/produksi/lhp/efficiency/daily", {
        token: tokenFor(makeAdmin()),
        query: { area: "SE", entity: "machine", month: "2026-09" },
      }),
    );
    await expectCsError(res, 400);
  });

  it("entities 400 when month is combined with dateFrom", async () => {
    const res = await entitiesGet(
      makeRequest("/api/cs/produksi/lhp/efficiency/entities", {
        token: tokenFor(makeAdmin()),
        query: { area: "SE", entity: "machine", month: "2026-09", dateFrom: "2026-09-01" },
      }),
    );
    await expectCsError(res, 400);
  });
});
