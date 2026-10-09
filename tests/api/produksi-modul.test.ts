import { beforeEach, describe, expect, it, vi } from "vitest";

// Keep `moduleBySlugOrThrow` real — the route factories call it at import time to
// resolve each module's area code. Only the data-access functions are mocked.
vi.mock("@/lib/produksi/produksi.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/produksi/produksi.service")>();
  return {
    ...actual,
    createEntry: vi.fn(),
    listEntries: vi.fn(),
    exportEntries: vi.fn(),
    updateEntry: vi.fn(),
    deleteEntryRecord: vi.fn(),
    recentHistory: vi.fn(),
  };
});

import * as produksiService from "@/lib/produksi/produksi.service";
import { MODULES, MODULE_SLUGS, type ModuleSlug } from "@/lib/constants";
import { makeRequest } from "../helpers/request";
import { makeAdmin, makeUser, tokenFor } from "../helpers/auth";
import { expectCsError, expectCsOk } from "../helpers/envelope";

const admin = makeAdmin();

type Handler = (req: Request, ctx?: { params: Record<string, string> }) => Promise<Response>;

/** Lazily resolves the route factories (they must not throw at import). */
async function routesFor(slug: ModuleSlug) {
  const { moduleRoutes } = await import("@/lib/produksi/module-routes");
  const { moduleIdRoutes } = await import("@/lib/produksi/module-id-routes");
  const { moduleExportRoutes } = await import("@/lib/produksi/module-export-routes");
  return {
    list: moduleRoutes(slug) as { POST: Handler; GET: Handler; mod: { code: string; label: string } },
    byId: moduleIdRoutes(slug) as { PUT: Handler; DELETE: Handler; mod: { code: string; label: string } },
    exportRoute: moduleExportRoutes(slug) as { GET: Handler; mod: { code: string; label: string } },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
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
    vi.mocked(produksiService.listEntries).mockResolvedValue({
      data: [{ id: 1 }] as never,
      pagination: { page: 1, pageSize: 15, total: 1, totalPages: 1 },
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
    vi.mocked(produksiService.exportEntries).mockResolvedValue({ data: [{ id: 1 }] as never, truncated: false });
    const res = await exportRoute.GET(
      makeRequest(`/api/cs/produksi/${slug}/export`, { token: tokenFor(admin) }),
    );
    const body = await expectCsOk<{ data: unknown[]; truncated: boolean }>(res, 200);
    expect(body.truncated).toBe(false);
  });
});

// ── Success paths + area-rule gate on the *specific* module code. ─────────────
describe("produksi module success + area rule (SE)", () => {
  it("POST 201 returns only { message } and calls the service with the user", async () => {
    const { list } = await routesFor("se");
    vi.mocked(produksiService.createEntry).mockResolvedValue(undefined as never);

    const seEditor = makeUser({ id: 42, permissions: ["production:se:create"] });
    const res = await list.POST(
      makeRequest("/api/cs/produksi/se", { method: "POST", token: tokenFor(seEditor), body: validSeEntry() }),
    );

    const body = await expectCsOk<{ message: string }>(res, 201);
    expect(body).not.toHaveProperty("data");
    expect(body.message).toBe("Sealing Element data created successfully");
    expect(vi.mocked(produksiService.createEntry)).toHaveBeenCalledTimes(1);
    const [mod, , user] = vi.mocked(produksiService.createEntry).mock.calls[0];
    expect(mod.code).toBe("SE");
    expect(user.id).toBe(42);
  });

  it("POST 403 when holding another area's rule only", async () => {
    const { list } = await routesFor("se");
    const djgUser = makeUser({ permissions: ["production:djg:create"] });
    const res = await list.POST(
      makeRequest("/api/cs/produksi/se", { method: "POST", token: tokenFor(djgUser), body: validSeEntry() }),
    );
    await expectCsError(res, 403);
    expect(vi.mocked(produksiService.createEntry)).not.toHaveBeenCalled();
  });

  it("PUT 200 with a success message", async () => {
    const { byId } = await routesFor("se");
    vi.mocked(produksiService.updateEntry).mockResolvedValue(undefined as never);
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
    expect(vi.mocked(produksiService.updateEntry)).toHaveBeenCalledWith(
      expect.objectContaining({ code: "SE" }),
      7,
      expect.any(Object),
    );
  });

  it("DELETE 200 with a success message", async () => {
    const { byId } = await routesFor("se");
    vi.mocked(produksiService.deleteEntryRecord).mockResolvedValue(undefined as never);
    const res = await byId.DELETE(
      makeRequest("/api/cs/produksi/se/7", { method: "DELETE", token: tokenFor(admin) }),
      { params: { module: "se", id: "7" } },
    );
    const body = await expectCsOk<{ message: string }>(res, 200);
    expect(body.message).toBe("Sealing Element data deleted successfully");
  });

  it("module metadata is wired to the right area code", async () => {
    const { list } = await routesFor("se");
    expect(list.mod.code).toBe("SE");
    expect(list.mod.label).toBe(MODULES.se.label);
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
