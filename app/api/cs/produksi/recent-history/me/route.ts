import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate } from "@/lib/auth/guard";
import { parseDateFilter, parsePagination } from "@/lib/utils";
import { recentHistory } from "@/lib/produksi/produksi.service";

/** GET /api/cs/produksi/recent-history/me  (authenticate only) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);

    const { filter, error } = parseDateFilter(searchParams);
    if (error) return csError(error, 400);

    const { page, pageSize } = parsePagination(searchParams, {
      defaultPageSize: 15,
      maxPageSize: 100,
    });

    const result = await recentHistory(user.id, {
      dateFrom: filter.from,
      dateTo: filter.to,
      page,
      pageSize,
    });
    return jsonResponse({ data: result.data, pagination: result.pagination }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
