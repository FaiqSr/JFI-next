import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, enforceModuleArea, isAdminBypass, requirePermission, scopedArea } from "@/lib/auth/guard";
import {
  MODULES,
  MODULE_CODES,
  MODULE_ORDER,
  PERMISSIONS,
  type ModuleCode,
  type ModuleKey,
} from "@/lib/constants";
import { parseDateFilter, timeToHHMM } from "@/lib/utils";
import { jakartaDayRange, toWireTimestamp } from "@/lib/timezone";
import { prisma } from "@/lib/prisma";
import { moduleDelegate } from "@/lib/prisma-delegates";
import { rankOperators, type TopEfficiencyOperator } from "@/lib/lhp/efficiency-rank";

/** Module display label used in recentActivities: "Ring 1", "DJG", ... */
const ACTIVITY_LABELS: Record<ModuleKey, string> = {
  ring1: "Ring 1",
  ring2: "Ring 2",
  ring3: "Ring 3",
  djg: "DJG",
  se: "SE",
  gnm: "GNM",
};

interface DashboardStats {
  totalRecords: number;
  totalFinishGood: number;
  totalNonProductiveMinutes: number;
  moduleCounts: Record<string, number>;
  nonProductiveBreakdown: {
    gantiOrderA: number;
    repairB: number;
    materialTungguC: number;
    operatorD: number;
    maintenanceE: number;
    checkingF: number;
  };
  topOperators: { name: string; operatorId: number | null; totalJobs: number; totalFg: number }[];
  topEfficiency: TopEfficiencyOperator[];
  recentActivities: {
    id: number;
    module: string;
    soNo: string | null;
    namaOperator: string;
    operatorId: number | null;
    productName: string | null;
    finishGood: number;
    timeStart: string | null;
    timeEnd: string | null;
    createdAt: string | null;
  }[];
}

interface AggregateRow {
  total: number;
  total_fg: number;
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

/** Inclusive [gte, lt) range on `createdAt` for a `YYYY-MM-DD` filter pair. */
function dateRange(dateFrom?: string, dateTo?: string): Record<string, Date> | undefined {
  return jakartaDayRange(dateFrom, dateTo);
}

async function aggregate(moduleKey: ModuleKey, dateFrom?: string, dateTo?: string): Promise<AggregateRow | null> {
  const mod = MODULES[moduleKey];
  const info = moduleDelegate(prisma, mod);
  const where: Record<string, unknown> = {};
  const range = dateRange(dateFrom, dateTo);
  if (range) where.createdAt = range;

  const sums: Record<string, true> = {};
  if (mod.hasStops) {
    for (const field of ["gantiOrderA", "repairB", "materialTungguC", "operatorD", "maintenanceE", "checkingF"]) {
      sums[field] = true;
    }
  }

  const agg = await info.delegate.aggregate({
    where,
    _count: { _all: true },
    _sum: { [info.fgField]: true, ...sums },
  });

  const sum = (agg._sum ?? {}) as Record<string, number | null>;
  return {
    total: (agg._count as { _all: number })._all,
    total_fg: Number(sum[info.fgField] ?? 0),
    a: Number(sum.gantiOrderA ?? 0),
    b: Number(sum.repairB ?? 0),
    c: Number(sum.materialTungguC ?? 0),
    d: Number(sum.operatorD ?? 0),
    e: Number(sum.maintenanceE ?? 0),
    f: Number(sum.checkingF ?? 0),
  };
}

async function topOperators(
  params: { dateFrom?: string; dateTo?: string },
  keys: ModuleKey[],
): Promise<DashboardStats["topOperators"]> {
  const acc = new Map<string, { name: string; operatorId: number | null; totalJobs: number; totalFg: number }>();

  const moduleGroups = await Promise.all(keys.map(async (key) => {
    const info = moduleDelegate(prisma, MODULES[key]);
    const where: Record<string, unknown> = {};
    const range = dateRange(params.dateFrom, params.dateTo);
    if (range) where.createdAt = range;

    const grouped =
      (await info.delegate.groupBy?.({
        by: ["operatorId"],
        where,
        _count: { _all: true },
        _sum: { [info.fgField]: true },
      })) ?? [];

    // Resolve the display names for the operators in this group in one query.
    const operatorIds = grouped
      .map((g) => (g as { operatorId: number | null }).operatorId)
      .filter((id): id is number => id !== null && id !== undefined);
    const users = operatorIds.length
      ? await prisma.user.findMany({
          where: { id: { in: operatorIds } },
          select: { id: true, fullName: true },
        })
      : [];
    const nameById = new Map(users.map((u) => [u.id, u.fullName]));

      return grouped.map((row) => {
        const g = row as { operatorId: number | null; _count: { _all: number }; _sum: Record<string, number | null> };
      return { g, displayName: g.operatorId === null ? "" : (nameById.get(g.operatorId) ?? ""), fgField: info.fgField };
    });
  }));

  for (const rows of moduleGroups) {
    for (const { g, displayName, fgField } of rows) {
      const idKey = g.operatorId === null ? `s:${displayName}` : `i:${g.operatorId}`;
      const existing = acc.get(idKey) ?? {
        name: displayName,
        operatorId: g.operatorId === null ? null : Number(g.operatorId),
        totalJobs: 0,
        totalFg: 0,
      };
      existing.totalJobs += Number(g._count?._all ?? 0);
      existing.totalFg += Number(g._sum?.[fgField] ?? 0);
      acc.set(idKey, existing);
    }
  }

  return [...acc.values()].sort((a, b) => b.totalJobs - a.totalJobs).slice(0, 10);
}

async function recentActivities(
  params: { dateFrom?: string; dateTo?: string },
  keys: ModuleKey[],
): Promise<DashboardStats["recentActivities"]> {
  const items: DashboardStats["recentActivities"] = [];

  const moduleItems = await Promise.all(keys.map(async (key) => {
    const mod = MODULES[key];
    const info = moduleDelegate(prisma, mod);
    const where: Record<string, unknown> = {};
    const range = dateRange(params.dateFrom, params.dateTo);
    if (range) where.createdAt = range;

    // Prisma forbids combining `select` and `include`, so the relation is
    // folded into the select.
    const select: Record<string, unknown> = {
      id: true,
      soNo: true,
      operatorId: true,
      [info.fgField]: true,
      timeStart: true,
      timeEnd: true,
      createdAt: true,
      operator: { select: { fullName: true } },
    };
    if (mod.hasProductName) select.productName = true;

    const rows = await info.delegate.findMany({
      where,
      select,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 15,
    });

    return rows.map((raw) => {
      const row = raw as Record<string, unknown> & { operator?: { fullName?: string } | null };
      return {
        id: Number(row.id),
        module: ACTIVITY_LABELS[key],
        soNo: (row.soNo as string) ?? null,
        namaOperator: row.operator?.fullName ?? "",
        operatorId: row.operatorId === null ? null : Number(row.operatorId),
        productName: (row.productName as string | null) ?? null,
        finishGood: Number(row[info.fgField] ?? 0),
        timeStart: timeToHHMM(row.timeStart as Date | string | null),
        timeEnd: timeToHHMM(row.timeEnd as Date | string | null),
        createdAt: row.createdAt instanceof Date ? toWireTimestamp(row.createdAt) : (row.createdAt as string | null),
      };
    });
  }));
  items.push(...moduleItems.flat());

  return items
    .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))
    .slice(0, 15);
}

async function getStats(params: {
  dateFrom?: string;
  dateTo?: string;
  module?: ModuleCode;
  /** Whether the caller may read LHP (ring/SE) efficiency figures. */
  canReadEfficiency: boolean;
}): Promise<DashboardStats> {
  const selectedKeys: ModuleKey[] = params.module
    ? MODULE_ORDER.filter((k) => MODULES[k].code === params.module)
    : MODULE_ORDER;

  let totalRecords = 0;
  let totalFinishGood = 0;
  const breakdown = { gantiOrderA: 0, repairB: 0, materialTungguC: 0, operatorD: 0, maintenanceE: 0, checkingF: 0 };

  const aggregateRows = await Promise.all(
    selectedKeys.map((key) => aggregate(key, params.dateFrom, params.dateTo)),
  );
  for (const row of aggregateRows) {
    if (!row) continue;
    totalRecords += Number(row.total ?? 0);
    totalFinishGood += Number(row.total_fg ?? 0);
    breakdown.gantiOrderA += Number(row.a ?? 0);
    breakdown.repairB += Number(row.b ?? 0);
    breakdown.materialTungguC += Number(row.c ?? 0);
    breakdown.operatorD += Number(row.d ?? 0);
    breakdown.maintenanceE += Number(row.e ?? 0);
    breakdown.checkingF += Number(row.f ?? 0);
  }

  const totalNonProductiveMinutes =
    breakdown.gantiOrderA +
    breakdown.repairB +
    breakdown.materialTungguC +
    breakdown.operatorD +
    breakdown.maintenanceE +
    breakdown.checkingF;

  // moduleCounts is always global (not scoped to the selected module) for admins.
  // When a `module` filter is present (foreman scope), only count that module so
  // cross-area counts never leak to a foreman.
  const moduleCounts: Record<string, number> = {};
  const countKeys: ModuleKey[] = params.module ? selectedKeys : MODULE_ORDER;
  const counts = await Promise.all(countKeys.map(async (key) => {
    const info = moduleDelegate(prisma, MODULES[key]);
    const where: Record<string, unknown> = {};
    const range = dateRange(params.dateFrom, params.dateTo);
    if (range) where.createdAt = range;
    return [key, await info.delegate.count({ where })] as const;
  }));
  for (const [key, count] of counts) moduleCounts[key] = count;

  const [topOperatorsData, recentActivitiesData] = await Promise.all([
    topOperators(params, selectedKeys),
    recentActivities(params, selectedKeys),
  ]);

  // Efficiency is LHP-only (ring/SE). Without lhp:read the ranking is empty
  // rather than a diluted figure that counts DJG/GNM as 0%. An admin bypasses
  // the permission check (matching `requirePermission`).
  let topEfficiencyData: TopEfficiencyOperator[] = [];
  if (params.canReadEfficiency) {
    try {
      topEfficiencyData = await rankOperators({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
        module: params.module,
        topN: 10,
      });
    } catch {
      // The efficiency ledger is a secondary panel — never let it 500 the
      // whole dashboard (e.g. an empty/unavailable kode master).
      topEfficiencyData = [];
    }
  }

  return {
    totalRecords,
    totalFinishGood,
    totalNonProductiveMinutes,
    moduleCounts,
    nonProductiveBreakdown: breakdown,
    topOperators: topOperatorsData,
    topEfficiency: topEfficiencyData,
    recentActivities: recentActivitiesData,
  };
}

/** GET /api/cs/produksi/dashboard/stats  (dashboard:access) */
export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.DASHBOARD_ACCESS);

    const moduleParam = searchParams.get("module") ?? undefined;
    if (moduleParam !== undefined && !MODULE_CODES.includes(moduleParam as ModuleCode)) {
      return csError(`module must be one of: ${MODULE_CODES.join(", ")}`, 400);
    }

    // Callers holding area rules are scoped to the areas they are allowed to
    // read: a single-area caller is pinned, a multi-area caller may choose but
    // must hold a rule for the requested area.
    let moduleFilter: ModuleCode | undefined = moduleParam as ModuleCode | undefined;
    const pinned = scopedArea(user);
    if (pinned) {
      if (moduleParam !== undefined) enforceModuleArea(user, moduleParam as ModuleCode);
      moduleFilter = pinned;
    } else if (moduleParam !== undefined) {
      enforceModuleArea(user, moduleParam as ModuleCode);
    }

    const { filter, error } = parseDateFilter(searchParams);
    if (error) return csError(error, 400);

    const canReadEfficiency =
      isAdminBypass(user) || user.permissions.includes(PERMISSIONS.LHP_READ);

    const data = await getStats({
      dateFrom: filter.from,
      dateTo: filter.to,
      module: moduleFilter,
      canReadEfficiency,
    });
    return jsonResponse({ data }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
