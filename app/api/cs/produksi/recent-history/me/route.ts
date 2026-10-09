import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { buildPagination, csError } from "@/lib/http";
import { authenticate } from "@/lib/auth/guard";
import { MODULES, MODULE_ORDER } from "@/lib/constants";
import { parseDateFilter, parsePagination } from "@/lib/utils";
import { resolveJoinedName } from "@/lib/operator-name";
import * as repo from "@/lib/produksi/produksi.repo";

interface RecentHistoryItem {
  module: string;
  operatorId: number | null;
  namaOperator: string;
  soNo: string | null;
  productName: string | null;
  jobDescription: string | null;
  size: string | null;
  class: string | null;
  finishGoodFG: number | null;
  timeStart: string | null;
  timeEnd: string | null;
  createdAt: string | null;
}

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

    const items: RecentHistoryItem[] = [];
    for (const key of MODULE_ORDER) {
      const mod = MODULES[key];
      const { rows } = await repo.listEntries(mod, {
        dateFrom: filter.from,
        dateTo: filter.to,
        page: 1,
        // A generous window per module; final pagination happens after the merge.
        pageSize: 1000,
      });
      for (const row of rows) {
        if (Number(row.operator_id) !== user.id) continue;
        const wire = repo.toWire(row);
        items.push({
          module: mod.code,
          operatorId: Number(row.operator_id),
          namaOperator: resolveJoinedName(wire.operatorFullName),
          soNo: (row.so_no as string) ?? null,
          productName: (row.product_name as string | undefined) ?? null,
          jobDescription: (row.job_description as string) ?? null,
          size: (row.size as string | undefined) ?? null,
          class: (row.class as string | undefined) ?? null,
          finishGoodFG: (wire[mod.fgColumn === "fg" ? "fg" : "finishGoodFG"] as number | null) ?? null,
          timeStart: (wire.timeStart as string | null) ?? null,
          timeEnd: (wire.timeEnd as string | null) ?? null,
          createdAt: (wire.createdAt as string | null) ?? null,
        });
      }
    }

    items.sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));

    const total = items.length;
    const start = (page - 1) * pageSize;
    const data = items.slice(start, start + pageSize);

    return jsonResponse(
      { data, pagination: buildPagination(page, pageSize, total) },
      200,
    );
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
