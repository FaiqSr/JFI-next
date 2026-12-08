import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, enforceModuleArea, requirePermission, scopedArea } from "@/lib/auth/guard";
import {
  ALL_DATA_MAX_PAGE_SIZE,
  MODULES,
  MODULE_CODES,
  MODULE_ORDER,
  PERMISSIONS,
  type ModuleCode,
  type ModuleKey,
} from "@/lib/constants";
import { parsePagination } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { moduleDelegate } from "@/lib/prisma-delegates";
import { applyOperatorName } from "@/lib/operator-name";
import { toWire } from "@/lib/produksi/produksi.repo";

const MODULE_ALIASES: Record<string, ModuleCode> = {
  ring1: "RING_1",
  ring2: "RING_2",
  ring3: "RING_3",
  djg: "DJG",
  se: "SE",
  gnm: "GNM",
};

interface EntryList {
  rows: Record<string, unknown>[];
  total: number;
}

export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.DASHBOARD_ACCESS);

    const rawModule = searchParams.get("module") ?? undefined;
    let moduleCode: ModuleCode | undefined;
    if (rawModule !== undefined) {
      const upper = rawModule.toUpperCase().replace(/-/g, "_");
      if (MODULE_CODES.includes(upper as ModuleCode)) {
        moduleCode = upper as ModuleCode;
      } else if (MODULE_ALIASES[rawModule.toLowerCase()]) {
        moduleCode = MODULE_ALIASES[rawModule.toLowerCase()];
      } else {
        return csError(`module must be one of: ${MODULE_CODES.join(", ")}`, 400);
      }
    }

    const pinned = scopedArea(user);
    if (pinned) {
      if (moduleCode !== undefined) enforceModuleArea(user, moduleCode);
      moduleCode = pinned;
    } else if (moduleCode !== undefined) {
      enforceModuleArea(user, moduleCode);
    }

    const { page, pageSize: rawPageSize } = parsePagination(searchParams, {
      defaultPageSize: 15,
      maxPageSize: 100,
    });
    const pageSize = Math.min(ALL_DATA_MAX_PAGE_SIZE, Math.max(1, rawPageSize));

    const keys: ModuleKey[] = moduleCode
      ? MODULE_ORDER.filter((k) => MODULES[k].code === moduleCode)
      : MODULE_ORDER;

    const entries = await Promise.all(MODULE_ORDER.map(async (key) => {
      const info = moduleDelegate(prisma, MODULES[key]);
      const total = await info.delegate.count({});

      if (!keys.includes(key)) {
        return [key, { rows: [], total }] as const;
      }

      const rows = await info.delegate.findMany({
        include: { operator: { select: { fullName: true } } },
        orderBy: { id: "desc" },
        take: pageSize,
        skip: (page - 1) * pageSize,
      });
      return [key, {
        rows: rows.map((raw) => {
          const source = raw as Record<string, unknown> & { operator?: { fullName?: string } | null };
          const rest: Record<string, unknown> = { ...source };
          delete rest.operator;
          const wire = toWire(rest);
          return applyOperatorName(wire);
        }),
        total,
      }] as const;
    }));

    const result = Object.fromEntries(entries) as Record<string, EntryList>;
    const totals = Object.fromEntries(entries.map(([key, value]) => [key, value.total]));
    const totalAll = entries.reduce((sum, [key, value]) => sum + (keys.includes(key) ? value.total : 0), 0);

    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(result)) {
      data[key] = value.rows;
    }

    return jsonResponse(
      {
        data,
        pagination: {
          page,
          pageSize,
          total: totalAll,
          totalPages: Math.max(1, Math.ceil(totalAll / pageSize)),
        },
        totals,
      },
      200,
    );
  },
  { envelope: "cs", heavy: true },
);

export const runtime = "nodejs";
