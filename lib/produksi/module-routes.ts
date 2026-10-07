import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, requireAreaRule, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { parseDateFilter, parsePagination } from "@/lib/utils";
import { MODULE_SCHEMAS } from "@/lib/validation/produksi.schema";
import * as produksiService from "@/lib/produksi/produksi.service";

/** Shared handler factory for `POST/GET /api/cs/produksi/{module}`. */
export function moduleRoutes(slug: string) {
  const mod = produksiService.moduleBySlugOrThrow(slug);

  const POST = withApi(
    async ({ req, body }) => {
      const user = authenticate(req);
      requirePermission(user, PERMISSIONS.PRODUCTION_ENTRY_CREATE);
      requireAreaRule(user, mod.code, "create");

      const schema = MODULE_SCHEMAS[mod.slug];
      const parsed = schema.parse(await body()) as Record<string, unknown>;
      await produksiService.createEntry(mod, parsed, user);
      return jsonResponse({ message: `${mod.label} data created successfully` }, 201);
    },
    { envelope: "cs" },
  );

  const GET = withApi(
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

      const result = await produksiService.listEntries(mod, {
        search: searchParams.get("search") ?? undefined,
        dateFrom: filter.from,
        dateTo: filter.to,
        page,
        pageSize,
      });

      return jsonResponse({ data: result.data, pagination: result.pagination }, 200);
    },
    { envelope: "cs" },
  );

  return { POST, GET, mod };
}
