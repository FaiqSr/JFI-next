import { beforeEach, describe, expect, it, vi } from "vitest";

// The module routes now contain their business logic inline and call the
// production repo directly. Mock the data access; guard/zod/envelope stay real.
vi.mock("@/lib/produksi/produksi.repo", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/produksi/produksi.repo")>();
  return {
    ...actual,
    insertEntry: vi.fn(),
    listEntries: vi.fn(),
    findEntryById: vi.fn(),
    updateEntry: vi.fn(),
    deleteEntry: vi.fn(),
  };
});

import * as repo from "@/lib/produksi/produksi.repo";
import { MODULE_SLUGS, type ModuleSlug } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { makeAdmin, makeUser, tokenFor } from "../helpers/auth";
import { expectCsError, expectCsOk } from "../helpers/envelope";

// Explicit per-module imports: there is no shared factory any more, so every
// module owns its own list / [id] / export handlers.
import * as ringSatuList from "@/app/api/cs/produksi/ring-satu/route";
import * as ringSatuId from "@/app/api/cs/produksi/ring-satu/[id]/route";
import * as ringSatuExport from "@/app/api/cs/produksi/ring-satu/export/route";
import * as ringDuaList from "@/app/api/cs/produksi/ring-dua/route";
import * as ringDuaId from "@/app/api/cs/produksi/ring-dua/[id]/route";
import * as ringDuaExport from "@/app/api/cs/produksi/ring-dua/export/route";
import * as ringTigaList from "@/app/api/cs/produksi/ring-tiga/route";
import * as ringTigaId from "@/app/api/cs/produksi/ring-tiga/[id]/route";
import * as ringTigaExport from "@/app/api/cs/produksi/ring-tiga/export/route";
import * as djgList from "@/app/api/cs/produksi/djg/route";
import * as djgId from "@/app/api/cs/produksi/djg/[id]/route";
import * as djgExport from "@/app/api/cs/produksi/djg/export/route";
import * as seList from "@/app/api/cs/produksi/se/route";
import * as seId from "@/app/api/cs/produksi/se/[id]/route";
import * as seExport from "@/app/api/cs/produksi/se/export/route";
import * as gnmList from "@/app/api/cs/produksi/gnm/route";
import * as gnmId from "@/app/api/cs/produksi/gnm/[id]/route";
import * as gnmExport from "@/app/api/cs/produksi/gnm/export/route";

const admin = makeAdmin();

type Handler = (req: Request, ctx?: { params: Record<string, string> }) => Promise<Response>;

/** Resolves the concrete route handlers for a module slug (no shared factory). */
function routesFor(slug: ModuleSlug) {
  const map = {
    "ring-satu": { list: ringSatuList, byId: ringSatuId, exportRoute: ringSatuExport },
    "ring-dua": { list: ringDuaList, byId: ringDuaId, exportRoute: ringDuaExport },
    "ring-tiga": { list: ringTigaList, byId: ringTigaId, exportRoute: ringTigaExport },
    djg: { list: djgList, byId: djgId, exportRoute: djgExport },
    se: { list: seList, byId: seId, exportRoute: seExport },
    gnm: { list: gnmList, byId: gnmId, exportRoute: gnmExport },
  }[slug];
  return {
    list: map.list as { POST: Handler; GET: Handler },
    byId: map.byId as { PUT: Handler; DELETE: Handler },
    exportRoute: map.exportRoute as { GET: Handler },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(repo.listEntries).mockResolvedValue({ rows: [], total: 0 });
  vi.mocked(repo.findEntryById).mockResolvedValue({ id: 1 });
  vi.mocked(repo.updateEntry).mockResolvedValue(1);
  vi.mocked(repo.deleteEntry).mockResolvedValue(1);
});

// ── Every production module gets the same contract coverage. ──────────────────
describe.each(MODULE_SLUGS)("produksi module %s", (slug) => {
  it("GET list: 401 without a token", async () => {
    const { list } = await routesFor(slug);
    const res = await list.GET(makeRequest(`/api/cs/produksi/${slug}`));
    await expectCsError(res, 401);
  });

  it("GET list: 403 without a production area rule", async () => {
    const { list } = await routesFor(slug);
    const res = await list.GET(makeRequest(`/api/cs/produksi/${slug}`, { token: tokenFor(makeUser()) }));
    await expectCsError(res, 403);
  });

  it("GET list: 200 flat envelope with data + pagination", async () => {
    const { list } = await routesFor(slug);
    vi.mocked(repo.listEntries).mockResolvedValue({
      rows: [{ id: 1 }],
      total: 1,
    });
    const res = await list.GET(
      makeRequest(`/api/cs/produksi/${slug}`, { token: tokenFor(admin), query: { page: 1, pageSize: 15 } }),
    );
    const body = await expectCsOk<{ data: unknown[]; pagination: { total: number } }>(res, 200);
    expect(body).toHaveProperty("data");
    expect(body).toHaveProperty("pagination");
  });

  it("GET list: 400 on an invalid date filter", async () => {
    const { list } = await routesFor(slug);
    const res = await list.GET(
      makeRequest(`/api/cs/produksi/${slug}`, { token: tokenFor(admin), query: { dateFrom: "not-a-date" } }),
    );
    await expectCsError(res, 400);
  });

  it("GET list: forwards repeatable jobDesc filter to repo.listEntries", async () => {
    const { list } = await routesFor(slug);
    const res = await list.GET(
      makeRequest(`/api/cs/produksi/${slug}?jobDesc=BUBUT%201&jobDesc=CNC&jobDesc=BUBUT%201`, {
        token: tokenFor(admin),
      }),
    );
    await expectCsOk(res, 200);
    expect(vi.mocked(repo.listEntries)).toHaveBeenCalledWith(
      expect.objectContaining({ slug }),
      expect.objectContaining({ jobDesc: ["BUBUT 1", "CNC"] }),
    );
  });

  it("GET export: forwards repeatable jobDesc filter to repo.listEntries", async () => {
    const { exportRoute } = await routesFor(slug);
    const res = await exportRoute.GET(
      makeRequest(`/api/cs/produksi/${slug}/export?jobDesc=LASER%20CUTTING&jobDesc=DEBURING`, {
        token: tokenFor(admin),
      }),
    );
    await expectCsOk(res, 200);
    expect(vi.mocked(repo.listEntries)).toHaveBeenCalledWith(
      expect.objectContaining({ slug }),
      expect.objectContaining({ jobDesc: ["LASER CUTTING", "DEBURING"] }),
    );
  });

  it("GET list: forwards shift, hasReject, and productName filters to repo.listEntries", async () => {
    const { list } = await routesFor(slug);
    const res = await list.GET(
      makeRequest(`/api/cs/produksi/${slug}?shift=2&hasReject=1&productName=IR&productName=OR`, {
        token: tokenFor(admin),
      }),
    );
    await expectCsOk(res, 200);
    expect(vi.mocked(repo.listEntries)).toHaveBeenCalledWith(
      expect.objectContaining({ slug }),
      expect.objectContaining({ shift: 2, hasReject: true, productName: ["IR", "OR"] }),
    );
  });

  it("POST: 403 without the area create rule", async () => {
    const { list } = await routesFor(slug);
    const res = await list.POST(
      makeRequest(`/api/cs/produksi/${slug}`, { method: "POST", token: tokenFor(makeUser()), body: {} }),
    );
    await expectCsError(res, 403);
  });

  it("POST: 400 on invalid body", async () => {
    const { list } = await routesFor(slug);
    const res = await list.POST(
      makeRequest(`/api/cs/produksi/${slug}`, { method: "POST", token: tokenFor(admin), body: {} }),
    );
    await expectCsError(res, 400);
  });

  it("PUT [id]: 400 on a non-numeric id", async () => {
    const { byId } = await routesFor(slug);
    const res = await byId.PUT(
      makeRequest(`/api/cs/produksi/${slug}/abc`, {
        method: "PUT",
        token: tokenFor(admin),
        body: {},
      }),
    );
    await expectCsError(res, 400);
  });

  it("DELETE [id]: 400 on a non-numeric id", async () => {
    const { byId } = await routesFor(slug);
    const res = await byId.DELETE(
      makeRequest(`/api/cs/produksi/${slug}/0`, { method: "DELETE", token: tokenFor(admin) }),
    );
    await expectCsError(res, 400);
  });

  it("GET [id]: route module exposes no GET handler (405 by design)", async () => {
    const { byId } = await routesFor(slug);
    expect((byId as Record<string, unknown>).GET).toBeUndefined();
  });

  it("export: 200 returns a flat { data, truncated } payload", async () => {
    const { exportRoute } = await routesFor(slug);
    vi.mocked(repo.listEntries).mockResolvedValue({ rows: [{ id: 1 }], total: 1 });
    const res = await exportRoute.GET(
      makeRequest(`/api/cs/produksi/${slug}/export`, { token: tokenFor(admin) }),
    );
    const body = await expectCsOk<{ data: unknown[]; truncated: boolean }>(res, 200);
    expect(body.truncated).toBe(false);
  });
});

// ── Success paths + area-rule gate on the *specific* module code. ─────────────
describe("produksi module success + area rule (SE)", () => {
  it("POST 201 returns only { message } and calls the repo with the user's operator id", async () => {
    const { list } = await routesFor("se");
    vi.mocked(repo.insertEntry).mockResolvedValue(1);

    const seEditor = makeUser({ id: 42, permissions: ["production:se:create"] });
    const res = await list.POST(
      makeRequest("/api/cs/produksi/se", { method: "POST", token: tokenFor(seEditor), body: validSeEntry() }),
    );

    const body = await expectCsOk<{ message: string }>(res, 201);
    expect(body).not.toHaveProperty("data");
    expect(body.message).toBe("Sealing Element data created successfully");
    expect(vi.mocked(repo.insertEntry)).toHaveBeenCalledTimes(1);
    const [mod, values] = vi.mocked(repo.insertEntry).mock.calls[0];
    expect(mod.code).toBe("SE");
    expect(values.operator_id).toBe(42);
  });

  it("POST 403 when holding another area's rule only", async () => {
    const { list } = await routesFor("se");
    const djgUser = makeUser({ permissions: ["production:djg:create"] });
    const res = await list.POST(
      makeRequest("/api/cs/produksi/se", { method: "POST", token: tokenFor(djgUser), body: validSeEntry() }),
    );
    await expectCsError(res, 403);
    expect(vi.mocked(repo.insertEntry)).not.toHaveBeenCalled();
  });

  it("PUT 200 with a success message", async () => {
    const { byId } = await routesFor("se");
    const res = await byId.PUT(
      makeRequest("/api/cs/produksi/se/7", {
        method: "PUT",
        token: tokenFor(admin),
        body: validSeEntry(),
      }),
      { params: { module: "se", id: "7" } },
    );
    const body = await expectCsOk<{ message: string }>(res, 200);
    expect(body.message).toBe("Sealing Element data updated successfully");
    expect(vi.mocked(repo.updateEntry)).toHaveBeenCalledWith(
      expect.objectContaining({ code: "SE" }),
      7,
      expect.any(Object),
    );
  });

  it("DELETE 200 with a success message", async () => {
    const { byId } = await routesFor("se");
    const res = await byId.DELETE(
      makeRequest("/api/cs/produksi/se/7", { method: "DELETE", token: tokenFor(admin) }),
      { params: { module: "se", id: "7" } },
    );
    const body = await expectCsOk<{ message: string }>(res, 200);
    expect(body.message).toBe("Sealing Element data deleted successfully");
  });

  it("POST message is wired to the SE module label", async () => {
    const { list } = await routesFor("se");
    vi.mocked(repo.insertEntry).mockResolvedValue(1);
    const seEditor = makeUser({ id: 42, permissions: ["production:se:create"] });
    const res = await list.POST(
      makeRequest("/api/cs/produksi/se", { method: "POST", token: tokenFor(seEditor), body: validSeEntry() }),
    );
    const body = await expectCsOk<{ message: string }>(res, 201);
    expect(body.message).toBe("Sealing Element data created successfully");
  });
});

/** A minimal SE entry that satisfies the create schema (materials supplied so the NONE-note rules pass). */
function validSeEntry(): Record<string, unknown> {
  return {
    soNo: "SO-001",
    jobDescription: "WINDING 01",
    size: '1"',
    class: "150",
    hoop: "SS 304/304L",
    filler: "Ceramic",
    innerRing: "IR",
    outerRing: "OR",
    thickness: "3.5 MM",
    timeStart: "08:00",
    timeEnd: "16:00",
    finishGoodFG: 10,
    shift: 1,
  };
}
