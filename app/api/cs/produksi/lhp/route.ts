import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { AppError, buildPagination } from "@/lib/http";
import { authenticate, enforceLhpArea, requirePermission } from "@/lib/auth/guard";
import {
  LHP_AREAS,
  LHP_SUMMARY_CAP,
  MODULES,
  PERMISSIONS,
  type LhpArea,
} from "@/lib/constants";
import { isValidDate } from "@/lib/utils";
import { getEnv } from "@/lib/env";
import { NORMAL_SCHEMA } from "@/lib/validation/lhp.schema";
import { summarize } from "@/lib/lhp/calc";
import * as repo from "@/lib/lhp/lhp.repo";
import { buildLhpRow, kodeIndex } from "@/lib/lhp/lhp-row";

function validateFilters(filters: {
  area: LhpArea;
  dateFrom?: string;
  dateTo?: string;
}): void {
  if (!LHP_AREAS.includes(filters.area)) {
    throw new AppError(`area must be one of ${LHP_AREAS.join(", ")}`, 400);
  }
  if (filters.dateFrom && !isValidDate(filters.dateFrom)) {
    throw new AppError("dateFrom must not exceed dateTo", 400);
  }
  if (filters.dateTo && !isValidDate(filters.dateTo)) {
    throw new AppError("dateFrom must not exceed dateTo", 400);
  }
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    throw new AppError("dateFrom must not exceed dateTo", 400);
  }
}

export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_READ);

    const query = NORMAL_SCHEMA.parse(Object.fromEntries(searchParams));
    enforceLhpArea(user, query.area);

    const filters = {
      area: query.area,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      search: query.search,
      shift: query.shift,
    };
    const pagination = { page: query.page ?? 1, pageSize: query.pageSize ?? 15 };

    validateFilters(filters);
    const mod = repo.moduleForArea(filters.area, MODULES);
    const index = await kodeIndex(filters.area);

    if (filters.search || filters.shift !== undefined) {
      const { rows, truncated } = await repo.scanRows(mod, {
        area: filters.area,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        search: filters.search,
        cap: getEnv().LHP_SCAN_CAP,
      });
      const builtAll = rows.map((r) => buildLhpRow(filters.area, r, index));
      const built =
        filters.shift !== undefined
          ? builtAll.filter((r) => r.shift === filters.shift)
          : builtAll;
      const summary = summarize(built);
      const start = (pagination.page - 1) * pagination.pageSize;
      return jsonResponse(
        {
          data: built.slice(start, start + pagination.pageSize),
          summary,
          summaryCapped: false,
          truncated,
          pagination: buildPagination(pagination.page, pagination.pageSize, built.length),
        },
        200,
      );
    }

    const total = await repo.countRows(mod, {
      area: filters.area,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      search: filters.search,
    });

    const summaryRows = await repo.scanRows(mod, {
      area: filters.area,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      cap: LHP_SUMMARY_CAP,
    });
    const summaryBuilt = summaryRows.rows.map((r) => buildLhpRow(filters.area, r, index));
    const summary = summarize(summaryBuilt);

    const pageRows = await repo.pageRows(mod, {
      area: filters.area,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      limit: pagination.pageSize,
      offset: (pagination.page - 1) * pagination.pageSize,
    });
    const data = pageRows.map((r) => buildLhpRow(filters.area, r, index));

    return jsonResponse(
      {
        data,
        summary,
        summaryCapped: summaryRows.truncated,
        truncated: false,
        pagination: buildPagination(pagination.page, pagination.pageSize, total),
      },
      200,
    );
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
