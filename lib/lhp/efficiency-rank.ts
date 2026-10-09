/**
 * Lightweight operator-efficiency ranking for the dashboard leaderboard.
 *
 * Reuses the SAME primitives as the LHP efficiency report so the numbers here
 * and on the LHP "Efisiensi" screen agree. The dashboard can span every module
 * (including DJG/GNM), so it cannot call the area-scoped efficiency endpoint;
 * it composes `buildFlat` per module instead. DJG/GNM are not LHP areas, so the
 * machine kode index is empty for them and `st` is unavailable — their rows fall
 * back to time efficiency (see `rankRows`), identical to the LHP screen's
 * fallback when a machine cannot be mapped.
 */

import { MODULES, MODULE_ORDER, type ModuleConfig } from "../constants";
import { buildKodeIndex, type KodeIndex } from "./kode";
import * as repo from "./lhp.repo";
import * as masterRepo from "./lhp-master.repo";
import { buildFlat, type BuildFlatOptions } from "./efficiency-report";
import type { EfficiencyQuery, FlatRow } from "./efficiency";

/** One row of the dashboard leaderboard: an operator ranked by efficiency. */
export interface TopEfficiencyOperator {
  name: string;
  operatorId: number | null;
  /** Mean daily efficiency in % (`mean` of daily efficiency, like the report). */
  efficiency: number | null;
  productivity: number | null;
  /** productionMinutes / workMinutes × 100. */
  timeEfficiency: number | null;
  workMinutes: number;
  productionMinutes: number;
  quantity: number;
  reject: number;
  totalStop: number;
  workDays: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return round2(values.reduce((a, b) => a + b, 0) / values.length);
}

/** Partitions the selected modules by the kode index they resolve against. */
function groupModulesByContext(mods: ModuleConfig[]): { sig: string; mods: ModuleConfig[] }[] {
  const bySig = new Map<string, ModuleConfig[]>();
  for (const mod of mods) {
    // RING_1/RING_2/RING_3/SE each have their own master; DJG/GNM share the
    // (empty) non-LHP context so the kode index is only built for real areas.
    const sig = mod.isLhp ? mod.code : "__non_lhp__";
    const list = bySig.get(sig);
    if (list) list.push(mod);
    else bySig.set(sig, [mod]);
  }
  return [...bySig.entries()].map(([sig, group]) => ({ sig, mods: group }));
}

/** Builds one kode index per distinct LHP area; non-LHP areas get an empty one. */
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
  /** Null/undefined = not given (all modules); a value = one module code. */
  module?: string | null;
  search?: string;
  topN?: number;
}

/**
 * Ranks operators by efficiency. `search` is matched after ranking, using the
 * same rule as the LHP screen (`applySearch`): a term matches the operator name.
 */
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

/* ────────────────────────── pure (unit-testable) ────────────────────────── */

/** Mean of daily productivity/efficiency across the distinct days in `rows`. */
function dailyMeanEfficiency(rows: FlatRow[]): { productivity: number | null; efficiency: number | null } {
  const byDate = new Map<string, FlatRow[]>();
  for (const row of rows) {
    const list = byDate.get(row.date);
    if (list) list.push(row);
    else byDate.set(row.date, [row]);
  }

  const dailyProductivity: number[] = [];
  const dailyEfficiency: number[] = [];
  for (const dayRows of byDate.values()) {
    const prod = mean(dayRows.map((r) => r.productivity));
    const eff = mean(dayRows.map((r) => r.efficiency));
    if (prod !== null) dailyProductivity.push(prod);
    if (eff !== null) dailyEfficiency.push(eff);
  }

  return { productivity: mean(dailyProductivity), efficiency: mean(dailyEfficiency) };
}

/**
 * Reduces flat rows to one ranked row per operator, using the period totals for
 * the count columns and the daily-mean for the percentage columns (same as the
 * LHP report's `periodMetrics`). `efficiency` falls back to `timeEfficiency`
 * when no row carried a `st` (a `0` efficiency with a positive time efficiency
 * means the operator did work — the percentage is not a true zero).
 */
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

    const { productivity, efficiency } = dailyMeanEfficiency(group.rows);

    // Operators doing real work but with no `st` have a `0` efficiency and a
    // positive time efficiency. The LHP screen displays efficiency only; the
    // dashboard falls back so a whole area (e.g. DJG) is not shown as 0%.
    const timeEfficiency =
      totals.workMinutes > 0 ? round2((totals.productionMinutes / totals.workMinutes) * 100) : null;
    const adjustedEfficiency =
      efficiency === 0 && timeEfficiency !== null && timeEfficiency > 0 ? timeEfficiency : efficiency;

    out.push({
      name: name || "Tanpa Nama",
      operatorId: group.id,
      efficiency: adjustedEfficiency,
      productivity,
      timeEfficiency,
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

/** Sorts by adjusted efficiency (desc); tied/zero rows fall back to output. */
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
