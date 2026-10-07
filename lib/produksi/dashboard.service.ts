import { ALL_DATA_MAX_PAGE_SIZE, MODULES, MODULE_ORDER, type ModuleCode, type ModuleKey } from "../constants";
import { resolveJoinedName } from "../operator-name";
import { prisma } from "../prisma";
import { moduleDelegate } from "../prisma-delegates";
import { toWire } from "../produksi/produksi.repo";
import { timeToHHMM } from "../utils";
import { toWireTimestamp } from "../timezone";
import { jakartaDayRange } from "../timezone";

/** Dashboard aggregates — mirrors csServices `dashboard.service` / `dashboard.repo`. */

export interface DashboardStats {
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

/** Module display label used in recentActivities: "Ring 1", "DJG", ... */
const ACTIVITY_LABELS: Record<ModuleKey, string> = {
  ring1: "Ring 1",
  ring2: "Ring 2",
  ring3: "Ring 3",
  djg: "DJG",
  se: "SE",
  gnm: "GNM",
};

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

export async function getStats(params: {
  dateFrom?: string;
  dateTo?: string;
  module?: ModuleCode;
}): Promise<DashboardStats> {
  const selectedKeys: ModuleKey[] = params.module
    ? MODULE_ORDER.filter((k) => MODULES[k].code === params.module)
    : MODULE_ORDER;

  let totalRecords = 0;
  let totalFinishGood = 0;
  const breakdown = { gantiOrderA: 0, repairB: 0, materialTungguC: 0, operatorD: 0, maintenanceE: 0, checkingF: 0 };

  for (const key of selectedKeys) {
    const row = await aggregate(key, params.dateFrom, params.dateTo);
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
  for (const key of countKeys) {
    const info = moduleDelegate(prisma, MODULES[key]);
    const where: Record<string, unknown> = {};
    const range = dateRange(params.dateFrom, params.dateTo);
    if (range) where.createdAt = range;
    moduleCounts[`${key}`] = await info.delegate.count({ where });
  }

  const topOperatorsData = await topOperators(params, selectedKeys);
  const recentActivitiesData = await recentActivities(params, selectedKeys);

  return {
    totalRecords,
    totalFinishGood,
    totalNonProductiveMinutes,
    moduleCounts,
    nonProductiveBreakdown: breakdown,
    topOperators: topOperatorsData,
    recentActivities: recentActivitiesData,
  };
}

async function topOperators(
  params: { dateFrom?: string; dateTo?: string },
  keys: ModuleKey[],
): Promise<DashboardStats["topOperators"]> {
  const acc = new Map<string, { name: string; operatorId: number | null; totalJobs: number; totalFg: number }>();

  for (const key of keys) {
    const info = moduleDelegate(prisma, MODULES[key]);
    const where: Record<string, unknown> = {};
    const range = dateRange(params.dateFrom, params.dateTo);
    if (range) where.createdAt = range;

    const grouped = (await info.delegate.groupBy?.({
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

    for (const row of grouped) {
      const g = row as { operatorId: number | null; _count: { _all: number }; _sum: Record<string, number | null> };
      // Name comes from the relation; empty when the user was deleted.
      const displayName = g.operatorId === null ? "" : (nameById.get(g.operatorId) ?? "");
      const idKey = g.operatorId === null ? `s:${displayName}` : `i:${g.operatorId}`;
      const existing = acc.get(idKey) ?? {
        name: displayName,
        operatorId: g.operatorId === null ? null : Number(g.operatorId),
        totalJobs: 0,
        totalFg: 0,
      };
      existing.totalJobs += Number(g._count?._all ?? 0);
      existing.totalFg += Number(g._sum?.[info.fgField] ?? 0);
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

  for (const key of keys) {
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

    for (const raw of rows) {
      const row = raw as Record<string, unknown> & { operator?: { fullName?: string } | null };
      items.push({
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
      });
    }
  }

  return items
    .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))
    .slice(0, 15);
}

/* ───────────────────────────── dashboard/all-data ───────────────────────────── */

export interface AllDataResult {
  data: Record<string, EntryList>;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  totals: Record<string, number>;
}

interface EntryList {
  rows: Record<string, unknown>[];
  total: number;
}

export async function getAllData(params: {
  module?: ModuleCode;
  page: number;
  pageSize: number;
}): Promise<AllDataResult> {
  const pageSize = Math.min(ALL_DATA_MAX_PAGE_SIZE, Math.max(1, params.pageSize));
  const keys: ModuleKey[] = params.module
    ? MODULE_ORDER.filter((k) => MODULES[k].code === params.module)
    : MODULE_ORDER;

  const data: Record<string, EntryList> = {};
  const totals: Record<string, number> = {};
  let totalAll = 0;

  for (const key of MODULE_ORDER) {
    const info = moduleDelegate(prisma, MODULES[key]);
    const total = await info.delegate.count({});
    totals[key] = total;

    if (!keys.includes(key)) {
      data[key] = { rows: [], total };
      continue;
    }

    totalAll += total;
    const rows = await info.delegate.findMany({
      include: { operator: { select: { fullName: true } } },
      orderBy: { id: "desc" },
      take: pageSize,
      skip: (params.page - 1) * pageSize,
    });
    data[key] = {
      rows: rows.map((raw) => {
        const source = raw as Record<string, unknown> & { operator?: { fullName?: string } | null };
        const rest: Record<string, unknown> = { ...source };
        delete rest.operator;
        const wire = toWire(rest);
        wire.namaOperator = resolveJoinedName(source.operator?.fullName ?? "");
        delete wire.operatorFullName;
        return wire;
      }),
      total,
    };
  }

  return {
    data,
    pagination: {
      page: params.page,
      pageSize,
      total: totalAll,
      totalPages: Math.max(1, Math.ceil(totalAll / pageSize)),
    },
    totals,
  };
}
