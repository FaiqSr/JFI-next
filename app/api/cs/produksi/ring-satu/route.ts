import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { AppError, buildPagination, csError } from "@/lib/http";
import { authenticate, requireAreaRule, requirePermission } from "@/lib/auth/guard";
import { MODULES, PERMISSIONS } from "@/lib/constants";
import { parseDateFilter, parseJobDescFilter, parsePagination } from "@/lib/utils";
import { MODULE_SCHEMAS } from "@/lib/validation/produksi.schema";
import { applyOperatorName } from "@/lib/operator-name";
import * as repo from "@/lib/produksi/produksi.repo";

const mod = MODULES.ring1;

/** POST /api/cs/produksi/ring-satu */
export const POST = withApi(
  async ({ req, body }) => {
    const user = authenticate(req);
    requireAreaRule(user, mod.code, "create");

    const parsed = MODULE_SCHEMAS[mod.slug].parse(await body()) as Record<string, unknown>;
    const values = repo.payloadToColumns(parsed, { operatorId: user.id });
    try {
      await repo.insertEntry(mod, values);
    } catch (err) {
      // A dangling operator_id (user deleted after token issue) is an auth
      // problem, not a 500.
      const e = err as { code?: string };
      if (e?.code === "ER_NO_REFERENCED_ROW_2" || e?.code === "ER_NO_REFERENCED_ROW") {
        throw new AppError("Operator account is no longer valid", 401);
      }
      throw err;
    }

    return jsonResponse({ message: `${mod.label} data created successfully` }, 201);
  },
  { envelope: "cs" },
);

/** GET /api/cs/produksi/ring-satu */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.DASHBOARD_ACCESS);
    requireAreaRule(user, mod.code, "read");

    const { filter, error } = parseDateFilter(searchParams);
    if (error) return csError(error, 400);

    const { page, pageSize } = parsePagination(searchParams, {
      defaultPageSize: 15,
      maxPageSize: 100,
    });

    const { rows, total } = await repo.listEntries(mod, {
      search: searchParams.get("search") ?? undefined,
      dateFrom: filter.from,
      dateTo: filter.to,
      jobDesc: parseJobDescFilter(searchParams),
      page,
      pageSize,
    });

    // The name comes solely from the `users` LEFT JOIN on `operator_id`.
    const data = rows.map((row) => applyOperatorName(repo.toWire(row)));

    return jsonResponse({ data, pagination: buildPagination(page, pageSize, total) }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
