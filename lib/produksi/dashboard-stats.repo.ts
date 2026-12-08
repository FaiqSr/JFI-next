import {
  MODULES,
  MODULE_ORDER,
  type ModuleCode,
  type ModuleKey,
} from "@/lib/constants";
import { timeToHHMM } from "@/lib/utils";
import { jakartaDayRange, toWireTimestamp } from "@/lib/timezone";
import { prisma } from "@/lib/prisma";
import { moduleDelegate } from "@/lib/prisma-delegates";
import { rankOperators, type TopEfficiencyOperator } from "@/lib/lhp/efficiency-rank";

/** Label tampilan modul pada daftar aktivitas terbaru. */
const ACTIVITY_LABELS: Record<ModuleKey, string> = {
  ring1: "Ring 1",
  ring2: "Ring 2",
  ring3: "Ring 3",
  djg: "DJG",
  se: "SE",
  gnm: "GNM",
};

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

interface ModuleAggregateRow {
  total: number;
  totalFg: number;
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

const STOP_FIELDS = [
  "gantiOrderA",
  "repairB",
  "materialTungguC",
  "operatorD",
  "maintenanceE",
  "checkingF",
] as const;

async function aggregateModuleStats(
  moduleKey: ModuleKey,
  dateFrom?: string,
  dateTo?: string,
): Promise<ModuleAggregateRow> {
  const mod = MODULES[moduleKey];
  const info = moduleDelegate(prisma, mod);
  const where: Record<string, unknown> = {};
  const range = jakartaDayRange(dateFrom, dateTo);
  if (range) where.createdAt = range;

  const sums: Record<string, true> = {};
  if (mod.hasStops) {
    for (const field of STOP_FIELDS) sums[field] = true;
  }

  const agg = await info.delegate.aggregate({
    where,
    _count: { _all: true },
    _sum: { [info.fgField]: true, ...sums },
  });

  const sum = (agg._sum ?? {}) as Record<string, number | null>;
  return {
    total: (agg._count as { _all: number })._all,
    totalFg: Number(sum[info.fgField] ?? 0),
    a: Number(sum.gantiOrderA ?? 0),
    b: Number(sum.repairB ?? 0),
    c: Number(sum.materialTungguC ?? 0),
    d: Number(sum.operatorD ?? 0),
    e: Number(sum.maintenanceE ?? 0),
    f: Number(sum.checkingF ?? 0),
  };
}

async function queryTopOperators(
  params: { dateFrom?: string; dateTo?: string },
  keys: ModuleKey[],
): Promise<DashboardStats["topOperators"]> {
  const accumulated = new Map<
    string,
    { name: string; operatorId: number | null; totalJobs: number; totalFg: number }
  >();

  const moduleGroups = await Promise.all(
    keys.map(async (key) => {
      const info = moduleDelegate(prisma, MODULES[key]);
      const where: Record<string, unknown> = {};
      const range = jakartaDayRange(params.dateFrom, params.dateTo);
      if (range) where.createdAt = range;

      const grouped =
        (await info.delegate.groupBy?.({
          by: ["operatorId"],
          where,
          _count: { _all: true },
          _sum: { [info.fgField]: true },
        })) ?? [];

      const operatorIds = grouped
        .map((group) => (group as { operatorId: number | null }).operatorId)
        .filter((id): id is number => id !== null && id !== undefined);

      const users = operatorIds.length
        ? await prisma.user.findMany({
            where: { id: { in: operatorIds } },
            select: { id: true, fullName: true },
          })
        : [];
      const nameById = new Map(users.map((u) => [u.id, u.fullName]));

      return grouped.map((row) => {
        const group = row as {
          operatorId: number | null;
          _count: { _all: number };
          _sum: Record<string, number | null>;
        };
        return {
          group,
          displayName: group.operatorId === null ? "" : (nameById.get(group.operatorId) ?? ""),
          fgField: info.fgField,
        };
      });
    }),
  );

  for (const rows of moduleGroups) {
    for (const { group, displayName, fgField } of rows) {
      const idKey = group.operatorId === null ? `s:${displayName}` : `i:${group.operatorId}`;
      const existing = accumulated.get(idKey) ?? {
        name: displayName,
        operatorId: group.operatorId === null ? null : Number(group.operatorId),
        totalJobs: 0,
        totalFg: 0,
      };
      existing.totalJobs += Number(group._count?._all ?? 0);
      existing.totalFg += Number(group._sum?.[fgField] ?? 0);
      accumulated.set(idKey, existing);
    }
  }

  return [...accumulated.values()].sort((a, b) => b.totalJobs - a.totalJobs).slice(0, 10);
}

async function queryRecentActivities(
  params: { dateFrom?: string; dateTo?: string },
  keys: ModuleKey[],
): Promise<DashboardStats["recentActivities"]> {
  const moduleItems = await Promise.all(
    keys.map(async (key) => {
      const mod = MODULES[key];
      const info = moduleDelegate(prisma, mod);
      const where: Record<string, unknown> = {};
      const range = jakartaDayRange(params.dateFrom, params.dateTo);
      if (range) where.createdAt = range;

      // Prisma melarang `select` dan `include` bersamaan, jadi relasi operator
      // dimasukkan langsung ke dalam `select`.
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
          createdAt:
            row.createdAt instanceof Date
              ? toWireTimestamp(row.createdAt)
              : (row.createdAt as string | null),
        };
      });
    }),
  );

  return moduleItems
    .flat()
    .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))
    .slice(0, 15);
}

/** Menghimpun seluruh statistik, peringkat operator, dan aktivitas terbaru untuk dashboard. */
export async function buildDashboardStats(params: {
  dateFrom?: string;
  dateTo?: string;
  module?: ModuleCode;
  /** Apakah pemanggil berhak membaca metrik efisiensi LHP (Ring/SE). */
  canReadEfficiency: boolean;
}): Promise<DashboardStats> {
  const selectedKeys: ModuleKey[] = params.module
    ? MODULE_ORDER.filter((key) => MODULES[key].code === params.module)
    : MODULE_ORDER;

  let totalRecords = 0;
  let totalFinishGood = 0;
  const breakdown = {
    gantiOrderA: 0,
    repairB: 0,
    materialTungguC: 0,
    operatorD: 0,
    maintenanceE: 0,
    checkingF: 0,
  };

  const aggregateRows = await Promise.all(
    selectedKeys.map((key) => aggregateModuleStats(key, params.dateFrom, params.dateTo)),
  );
  for (const row of aggregateRows) {
    totalRecords += Number(row.total ?? 0);
    totalFinishGood += Number(row.totalFg ?? 0);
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

  // Untuk foreman yang di-scope ke satu modul, hanya hitung modul tersebut agar
  // jumlah entri area lain tidak bocor.
  const moduleCounts: Record<string, number> = {};
  const countKeys: ModuleKey[] = params.module ? selectedKeys : MODULE_ORDER;
  const counts = await Promise.all(
    countKeys.map(async (key) => {
      const info = moduleDelegate(prisma, MODULES[key]);
      const where: Record<string, unknown> = {};
      const range = jakartaDayRange(params.dateFrom, params.dateTo);
      if (range) where.createdAt = range;
      return [key, await info.delegate.count({ where })] as const;
    }),
  );
  for (const [key, count] of counts) moduleCounts[key] = count;

  const [topOperatorsData, recentActivitiesData] = await Promise.all([
    queryTopOperators(params, selectedKeys),
    queryRecentActivities(params, selectedKeys),
  ]);

  // Efisiensi hanya berlaku untuk area LHP (Ring/SE). Tanpa `lhp:read` atau jika
  // master kode bermasalah, panel ini dibiarkan kosong agar dashboard tidak 500.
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
