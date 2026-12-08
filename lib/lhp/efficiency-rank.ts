import { MODULES, MODULE_ORDER, type ModuleConfig } from "../constants";
import { buildKodeIndex, type KodeIndex } from "./kode";
import * as repo from "./lhp.repo";
import * as masterRepo from "./lhp-master.repo";
import { buildFlat, type BuildFlatOptions } from "./efficiency-report";
import type { EfficiencyQuery, FlatRow } from "./efficiency";

export interface TopEfficiencyOperator {
  name: string;
  operatorId: number | null;

  efficiency: number | null;
  productivity: number | null;

  timeEfficiency: number | null;
  workMinutes: number;
  productionMinutes: number;
  quantity: number;
  reject: number;
  totalStop: number;
  workDays: number;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return round3(values.reduce((a, b) => a + b, 0) / values.length);
}

function groupModulesByContext(mods: ModuleConfig[]): { sig: string; mods: ModuleConfig[] }[] {
  const bySig = new Map<string, ModuleConfig[]>();
  for (const mod of mods) {

    const sig = mod.isLhp ? mod.code : "__non_lhp__";
    const list = bySig.get(sig);
    if (list) list.push(mod);
    else bySig.set(sig, [mod]);
  }
  return [...bySig.entries()].map(([sig, group]) => ({ sig, mods: group }));
}

async function buildContexts(
  contexts: { sig: string; mods: ModuleConfig[] }[],
): Promise<Map<string, KodeIndex>> {
  const indexes = new Map<string, KodeIndex>();
  for (const ctx of contexts) {
    if (ctx.sig === "__non_lhp__") {
      indexes.set(ctx.sig, buildKodeIndex([], []));
      continue;
    }
    const [kode, alias] = await Promise.all([
      masterRepo.kodeByArea(ctx.sig),
      masterRepo.aliasByArea(ctx.sig),
    ]);
    indexes.set(ctx.sig, buildKodeIndex(kode, alias));
  }
  return indexes;
}

export interface RankOptions {
  dateFrom?: string;
  dateTo?: string;

  module?: string | null;
  search?: string;
  topN?: number;
}

export async function rankOperators(options: RankOptions): Promise<TopEfficiencyOperator[]> {
  const period = { from: options.dateFrom, to: options.dateTo };

  const mods: ModuleConfig[] = options.module
    ? MODULE_ORDER.map((k) => MODULES[k]).filter((m) => m.code === options.module)
    : MODULE_ORDER.map((k) => MODULES[k]);

  const contexts = groupModulesByContext(mods);
  const indexes = await buildContexts(contexts);

  const flat: FlatRow[] = [];
  for (const ctx of contexts) {
    const index = indexes.get(ctx.sig);
    for (const mod of ctx.mods) {
      const sourceRows = await repo.batchedRows(mod, {
        area: mod.code as unknown as EfficiencyQuery["area"],
        dateFrom: period.from,
        dateTo: period.to,
      });
      const built = await buildFlat(
        {
          area: mod.code as unknown as EfficiencyQuery["area"],
          entity: "operator",
          dateFrom: period.from,
          dateTo: period.to,
          page: 1,
          pageSize: 20,
        },
        period,
        { rows: sourceRows, index } satisfies BuildFlatOptions,
      );
      flat.push(...built.flat);
    }
  }

  const ranked = sortRanked(rankRows(flat));

  const search = (options.search ?? "").trim().toLowerCase();
  const filtered = search ? ranked.filter((r) => r.name.toLowerCase().includes(search)) : ranked;

  return filtered.slice(0, options.topN ?? 10);
}

function dailyMeanProductivity(rows: FlatRow[]): number | null {
  const byDate = new Map<string, FlatRow[]>();
  for (const row of rows) {
    const list = byDate.get(row.date);
    if (list) list.push(row);
    else byDate.set(row.date, [row]);
  }

  const dailyProductivity: number[] = [];
  for (const dayRows of byDate.values()) {
    const prod = mean(dayRows.map((r) => r.productivity));
    if (prod !== null) dailyProductivity.push(prod);
  }

  return mean(dailyProductivity);
}

export function rankRows(flat: FlatRow[]): TopEfficiencyOperator[] {
  const groups = new Map<string, { id: number | null; rows: FlatRow[] }>();
  for (const row of flat) {
    const key = row.operatorName || "";
    const existing = groups.get(key);
    if (existing) {
      existing.rows.push(row);
      if (existing.id === null && row.operatorId !== null) existing.id = row.operatorId;
    } else {
      groups.set(key, { id: row.operatorId, rows: [row] });
    }
  }

  const out: TopEfficiencyOperator[] = [];
  for (const [name, group] of groups) {
    const totals = { workMinutes: 0, productionMinutes: 0, quantity: 0, reject: 0, totalStop: 0 };
    for (const row of group.rows) {
      totals.workMinutes += row.workMinutes;
      totals.productionMinutes += row.productionMinutes;
      totals.quantity += row.quantity;
      totals.reject += row.reject;
      totals.totalStop += row.totalStop;
    }

    const productivity = dailyMeanProductivity(group.rows);

    const effProductionRatio = totals.quantity > 0 ? 100 : 0;
    const eff = productivity === null ? null : round3((productivity * effProductionRatio) / 100);

    out.push({
      name: name || "Tanpa Nama",
      operatorId: group.id,
      efficiency: eff,
      productivity,
      timeEfficiency: totals.workMinutes > 0 ? round3((totals.productionMinutes / totals.workMinutes) * 100) : null,
      workMinutes: totals.workMinutes,
      productionMinutes: totals.productionMinutes,
      quantity: totals.quantity,
      reject: totals.reject,
      totalStop: totals.totalStop,
      workDays: new Set(group.rows.map((r) => r.date).filter((d) => d !== "")).size,
    });
  }

  return out;
}

export function sortRanked(rows: TopEfficiencyOperator[]): TopEfficiencyOperator[] {
  return [...rows].sort((a, b) => {
    const ae = a.efficiency ?? 0;
    const be = b.efficiency ?? 0;
    if (be !== ae) return be - ae;
    if (b.quantity !== a.quantity) return b.quantity - a.quantity;
    if (a.totalStop !== b.totalStop) return a.totalStop - b.totalStop;
    return a.workMinutes - b.workMinutes;
  });
}
