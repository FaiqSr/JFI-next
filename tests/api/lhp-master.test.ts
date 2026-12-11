import { beforeEach, describe, expect, it, vi } from "vitest";

// The master routes now call the repo directly; mock the data access.
vi.mock("@/lib/lhp/lhp-master.repo", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/lhp/lhp-master.repo")>();
  return {
    ...actual,
    listKode: vi.fn(),
    findKode: vi.fn(),
    insertKode: vi.fn(),
    updateKode: vi.fn(),
    deleteKode: vi.fn(),
    listAlias: vi.fn(),
    findAlias: vi.fn(),
    insertAlias: vi.fn(),
    updateAlias: vi.fn(),
    deleteAlias: vi.fn(),
    masterCatalog: vi.fn(),
    distinctNamaMc: vi.fn(),
    distinctJobdesc: vi.fn(),
  };
});

import * as repo from "@/lib/lhp/lhp-master.repo";
import { GET as kodeGet, POST as kodePost, PUT as kodePut, DELETE as kodeDelete } from "@/app/api/cs/produksi/lhp/master/kode/route";
import { GET as aliasGet, POST as aliasPost, PUT as aliasPut, DELETE as aliasDelete } from "@/app/api/cs/produksi/lhp/master/mesin-alias/route";
import { GET as namaMcGet } from "@/app/api/cs/produksi/lhp/master/nama-mc/route";
import { GET as jobdescGet } from "@/app/api/cs/produksi/lhp/master/jobdesc-options/route";
import { GET as catalogGet } from "@/app/api/cs/produksi/lhp/master-catalog/route";
import { PERMISSIONS } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { makeUser, tokenFor } from "../helpers/auth";
import { expectCsError, expectCsOk } from "../helpers/envelope";

const masterReader = makeUser({ id: 1, permissions: [PERMISSIONS.LHP_MASTER_READ] });
const masterManager = makeUser({ id: 2, permissions: [PERMISSIONS.LHP_MASTER_READ, PERMISSIONS.LHP_MASTER_MANAGE] });
const plain = makeUser({ id: 3, permissions: [] });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(repo.listKode).mockResolvedValue({ rows: [], total: 0 });
  vi.mocked(repo.listAlias).mockResolvedValue({ rows: [], total: 0 });
  // Default: no existing row (so creates proceed) and update affects one row.
  vi.mocked(repo.findKode).mockResolvedValue(null);
  vi.mocked(repo.findAlias).mockResolvedValue(null);
  vi.mocked(repo.updateKode).mockResolvedValue(1);
  vi.mocked(repo.updateAlias).mockResolvedValue(1);
  vi.mocked(repo.deleteKode).mockResolvedValue(1);
  vi.mocked(repo.deleteAlias).mockResolvedValue(1);
});

describe("/api/cs/produksi/lhp/master/kode", () => {
  it("GET 403 without lhp:master:read", async () => {
    const res = await kodeGet(
      makeRequest("/api/cs/produksi/lhp/master/kode", { token: tokenFor(plain), query: { area: "SE" } }),
    );
    await expectCsError(res, 403);
  });

  it("GET 400 when area is missing", async () => {
    const res = await kodeGet(
      makeRequest("/api/cs/produksi/lhp/master/kode", { token: tokenFor(masterReader) }),
    );
    await expectCsError(res, 400);
  });

  it("GET 200 returns data + pagination", async () => {
    vi.mocked(repo.listKode).mockResolvedValue({
      rows: [{ area: "SE", kode: "P1", size_norm: "", proses: "", nama_mc: "M1", size: "", class_name: null, st: 1.5, updated_at: "" }],
      total: 1,
    });
    const res = await kodeGet(
      makeRequest("/api/cs/produksi/lhp/master/kode", { token: tokenFor(masterReader), query: { area: "SE" } }),
    );
    const body = await expectCsOk<{ data: unknown[]; pagination: unknown }>(res, 200);
    expect(body).toHaveProperty("pagination");
    expect(vi.mocked(repo.listKode)).toHaveBeenCalledWith(
      expect.objectContaining({ area: "SE", limit: 20, offset: 0 }),
    );
  });

  it("GET 200 forwards namaMc and hasSt filters to repo.listKode", async () => {
    vi.mocked(repo.listKode).mockResolvedValue({ rows: [], total: 0 });
    const res = await kodeGet(
      makeRequest("/api/cs/produksi/lhp/master/kode", {
        token: tokenFor(masterReader),
        query: { area: "SE", namaMc: "WINDING 01", hasSt: "no" },
      }),
    );
    await expectCsOk(res, 200);
    expect(vi.mocked(repo.listKode)).toHaveBeenCalledWith(
      expect.objectContaining({ area: "SE", namaMc: "WINDING 01", hasSt: "no" }),
    );
  });

  it("POST 403 without lhp:master:manage", async () => {
    const res = await kodePost(
      makeRequest("/api/cs/produksi/lhp/master/kode", {
        method: "POST",
        token: tokenFor(masterReader),
        body: { area: "SE", kode: "P1", namaMc: "M1" },
      }),
    );
    await expectCsError(res, 403);
  });

  it("POST 400 when nama_mc is missing", async () => {
    const res = await kodePost(
      makeRequest("/api/cs/produksi/lhp/master/kode", {
        method: "POST",
        token: tokenFor(masterManager),
        body: { area: "SE", kode: "P1" },
      }),
    );
    await expectCsError(res, 400);
  });

  it("POST 201 creates the KODE", async () => {
    const res = await kodePost(
      makeRequest("/api/cs/produksi/lhp/master/kode", {
        method: "POST",
        token: tokenFor(masterManager),
        body: { area: "SE", kode: "P1", namaMc: "M1", st: 1.5 },
      }),
    );
    const body = await expectCsOk<{ message: string }>(res, 201);
    expect(body.message).toBe("KODE P1 data created successfully");
    expect(vi.mocked(repo.insertKode)).toHaveBeenCalledTimes(1);
  });

  it("PUT 400 when the body has no key", async () => {
    const res = await kodePut(
      makeRequest("/api/cs/produksi/lhp/master/kode", {
        method: "PUT",
        token: tokenFor(masterManager),
        body: { area: "SE" },
      }),
    );
    await expectCsError(res, 400);
  });

  it("PUT 200 updates the KODE", async () => {
    vi.mocked(repo.findKode).mockResolvedValue({ area: "SE", kode: "P1", size_norm: "", proses: "" });
    const res = await kodePut(
      makeRequest("/api/cs/produksi/lhp/master/kode", {
        method: "PUT",
        token: tokenFor(masterManager),
        body: {
          key: { area: "SE", kode: "P1" },
          data: { area: "SE", kode: "P1", namaMc: "M2" },
        },
      }),
    );
    const body = await expectCsOk<{ message: string }>(res, 200);
    expect(body.message).toBe("KODE P1 data updated successfully");
  });

  it("DELETE 200 removes the KODE", async () => {
    const res = await kodeDelete(
      makeRequest("/api/cs/produksi/lhp/master/kode", {
        method: "DELETE",
        token: tokenFor(masterManager),
        body: { area: "SE", kode: "P1" },
      }),
    );
    const body = await expectCsOk<{ message: string }>(res, 200);
    expect(body.message).toBe("KODE P1 data deleted successfully");
  });
});

describe("/api/cs/produksi/lhp/master/mesin-alias", () => {
  it("GET 403 without lhp:master:read", async () => {
    const res = await aliasGet(
      makeRequest("/api/cs/produksi/lhp/master/mesin-alias", { token: tokenFor(plain), query: { area: "SE" } }),
    );
    await expectCsError(res, 403);
  });

  it("GET 200 returns the alias page", async () => {
    const res = await aliasGet(
      makeRequest("/api/cs/produksi/lhp/master/mesin-alias", { token: tokenFor(masterReader), query: { area: "SE" } }),
    );
    await expectCsOk(res, 200);
  });

  it("POST 201 creates the alias with a label in the message", async () => {
    const res = await aliasPost(
      makeRequest("/api/cs/produksi/lhp/master/mesin-alias", {
        method: "POST",
        token: tokenFor(masterManager),
        body: { area: "SE", jobdescNorm: "WINDING", namaMc: "W 10" },
      }),
    );
    const body = await expectCsOk<{ message: string }>(res, 201);
    expect(body.message).toBe("MESIN ALIAS WINDING data created successfully");
  });

  it("PUT 400 when key is missing", async () => {
    const res = await aliasPut(
      makeRequest("/api/cs/produksi/lhp/master/mesin-alias", {
        method: "PUT",
        token: tokenFor(masterManager),
        body: { area: "SE" },
      }),
    );
    await expectCsError(res, 400);
  });

  it("PUT 200 updates the alias", async () => {
    vi.mocked(repo.findAlias).mockResolvedValue({ area: "SE", jobdesc_norm: "WINDING", nama_mc: "W 10" });
    const res = await aliasPut(
      makeRequest("/api/cs/produksi/lhp/master/mesin-alias", {
        method: "PUT",
        token: tokenFor(masterManager),
        body: { key: { area: "SE", jobdescNorm: "WINDING" }, data: { area: "SE", jobdescNorm: "WINDING", namaMc: "W 11" } },
      }),
    );
    const body = await expectCsOk<{ message: string }>(res, 200);
    expect(body.message).toBe("MESIN ALIAS WINDING data updated successfully");
  });

  it("DELETE 200 removes the alias", async () => {
    const res = await aliasDelete(
      makeRequest("/api/cs/produksi/lhp/master/mesin-alias", {
        method: "DELETE",
        token: tokenFor(masterManager),
        body: { area: "SE", jobdescNorm: "WINDING" },
      }),
    );
    const body = await expectCsOk<{ message: string }>(res, 200);
    expect(body.message).toBe("MESIN ALIAS WINDING data deleted successfully");
  });
});

describe("GET /api/cs/produksi/lhp/master/nama-mc", () => {
  it("400 on a missing area", async () => {
    const res = await namaMcGet(
      makeRequest("/api/cs/produksi/lhp/master/nama-mc", { token: tokenFor(masterReader) }),
    );
    await expectCsError(res, 400);
  });

  it("200 returns the machine names", async () => {
    vi.mocked(repo.distinctNamaMc).mockResolvedValue(["W 10", "W 11"]);
    const res = await namaMcGet(
      makeRequest("/api/cs/produksi/lhp/master/nama-mc", { token: tokenFor(masterReader), query: { area: "SE" } }),
    );
    const body = await expectCsOk<{ data: string[] }>(res, 200);
    expect(body.data).toEqual(["W 10", "W 11"]);
  });
});

describe("GET /api/cs/produksi/lhp/master/jobdesc-options", () => {
  it("403 without production:entry:access or dashboard:access", async () => {
    const res = await jobdescGet(
      makeRequest("/api/cs/produksi/lhp/master/jobdesc-options", { token: tokenFor(masterReader), query: { area: "SE" } }),
    );
    await expectCsError(res, 403);
  });

  it("200 returns job descriptions for production:entry:access (no area scoping)", async () => {
    vi.mocked(repo.distinctJobdesc).mockResolvedValue(["WINDING 01"]);
    const reader = makeUser({ permissions: [PERMISSIONS.PRODUCTION_ENTRY_ACCESS] });
    const res = await jobdescGet(
      makeRequest("/api/cs/produksi/lhp/master/jobdesc-options", { token: tokenFor(reader), query: { area: "SE" } }),
    );
    const body = await expectCsOk<{ data: string[] }>(res, 200);
    expect(body.data).toEqual(["WINDING 01"]);
  });

  it("200 returns job descriptions for dashboard:access", async () => {
    vi.mocked(repo.distinctJobdesc).mockResolvedValue(["LASER CUTTING"]);
    const viewer = makeUser({ permissions: [PERMISSIONS.DASHBOARD_ACCESS] });
    const res = await jobdescGet(
      makeRequest("/api/cs/produksi/lhp/master/jobdesc-options", { token: tokenFor(viewer), query: { area: "RING_1" } }),
    );
    const body = await expectCsOk<{ data: string[] }>(res, 200);
    expect(body.data).toEqual(["LASER CUTTING"]);
  });

  it("400 on a missing area", async () => {
    const reader = makeUser({ permissions: [PERMISSIONS.PRODUCTION_ENTRY_ACCESS] });
    const res = await jobdescGet(
      makeRequest("/api/cs/produksi/lhp/master/jobdesc-options", { token: tokenFor(reader) }),
    );
    await expectCsError(res, 400);
  });
});

describe("GET /api/cs/produksi/lhp/master-catalog", () => {
  it("403 without production:entry:create", async () => {
    const res = await catalogGet(
      makeRequest("/api/cs/produksi/lhp/master-catalog", { token: tokenFor(masterReader), query: { area: "SE" } }),
    );
    await expectCsError(res, 403);
  });

  it("200 returns the catalog (no area scoping)", async () => {
    vi.mocked(repo.masterCatalog).mockResolvedValue([]);
    const creator = makeUser({ permissions: [PERMISSIONS.PRODUCTION_ENTRY_CREATE] });
    const res = await catalogGet(
      makeRequest("/api/cs/produksi/lhp/master-catalog", { token: tokenFor(creator), query: { area: "SE" } }),
    );
    await expectCsOk(res, 200);
    expect(vi.mocked(repo.masterCatalog)).toHaveBeenCalledWith("SE");
  });

  it("400 on an invalid area", async () => {
    const creator = makeUser({ permissions: [PERMISSIONS.PRODUCTION_ENTRY_CREATE] });
    const res = await catalogGet(
      makeRequest("/api/cs/produksi/lhp/master-catalog", { token: tokenFor(creator), query: { area: "DJG" } }),
    );
    await expectCsError(res, 400);
  });
});
