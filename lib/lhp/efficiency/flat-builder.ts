import { LHP_SUMMARY_CAP, MODULES } from "@/lib/constants";
import { resolveJoinedName } from "@/lib/operator-name";
import { toWireTimestamp } from "@/lib/timezone";
import { timeToHHMM } from "@/lib/utils";
import { workMinutes } from "../calc";
import { buildKodeIndex, resolveKode, type KodeIndex } from "../kode";
import * as masterRepo from "../lhp-master.repo";
import * as repo from "../lhp.repo";
import { round3 } from "./metrics";
import { machineIdentity, operatorIdentity } from "./query";
import type { EfficiencyQuery, FlatRow } from "./types";

/**
 * Opsi sumber data yang sudah dimuat sebelumnya untuk `buildFlat`, agar pemanggil
 * lintas-area cukup mengambil baris dan membangun indeks kode sekali per modul.
 */
export interface BuildFlatOptions {
  rows?: Record<string, unknown>[];
  /** Indeks kode yang sudah dibangun sebelumnya (dipakai bersama `rows`). */
  index?: KodeIndex;
}

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Mengubah baris mentah database menjadi daftar `FlatRow` terhitung untuk laporan LHP/OEE. */
export async function buildFlat(
  query: EfficiencyQuery,
  period: { from?: string; to?: string },
  options?: BuildFlatOptions,
): Promise<{ flat: FlatRow[]; warnings: Set<string>; complete: boolean; sourceCount: number }> {
  const mod = repo.moduleForArea(query.area, MODULES);
  const sourceRows =
    options?.rows ??
    (await repo.batchedRows(mod, {
      area: query.area,
      dateFrom: period.from,
      dateTo: period.to,
    }));

  const warnings = new Set<string>();
  const complete = sourceRows.length <= LHP_SUMMARY_CAP;
  let rows = sourceRows;
  if (!complete) {
    warnings.add("Sumber dipotong pada batas scan; hasil mungkin tidak lengkap.");
    rows = sourceRows.slice(0, LHP_SUMMARY_CAP);
  }

  const index =
    options?.index ??
    buildKodeIndex(
      await masterRepo.kodeByArea(query.area),
      await masterRepo.aliasByArea(query.area),
    );

  const flat: FlatRow[] = [];
  for (const row of rows) {
    const resolved = resolveKode(
      {
        jobDescription: row.job_description as string,
        size: (row.size as string) ?? null,
        productName: (row.product_name as string) ?? null,
      },
      index,
    );
    if (resolved.matchStatus === "UNMATCHED") warnings.add("Sebagian baris mesin belum terpetakan.");
    if (resolved.matchStatus === "AMBIGUOUS") warnings.add("Sebagian baris mesin ambigu.");
    if (resolved.st === null) warnings.add("Sebagian baris tanpa standard time (st).");

    const operatorId =
      row.operator_id === null || row.operator_id === undefined ? null : Number(row.operator_id);
    const operatorName = resolveJoinedName(row.operator_full_name);
    const opIdentity = operatorIdentity(operatorName, operatorId, Number(row.id));
    if (opIdentity.identity === "legacy") warnings.add("Terdapat identitas operator legacy (tanpa id).");
    if (opIdentity.identity === "unknown") warnings.add("Terdapat baris tanpa identitas operator.");

    const menit = workMinutes(
      timeToHHMM(row.time_start as string),
      timeToHHMM(row.time_end as string),
    );
    const a = toNumber(row.ganti_order_a);
    const b = toNumber(row.repair_b);
    const c = toNumber(row.material_tunggu_c);
    const d = toNumber(row.operator_d);
    const e = toNumber(row.maintenance_e);
    const f = toNumber(row.checking_f);
    const totalStop = a + b + c + d + e + f;
    const productionMinutes = menit - totalStop;
    const quantity = toNumber(row.finish_good_fg);
    const reject = toNumber(row.reject);
    const rework = toNumber(row.rework);
    const shift =
      row.shift === null || row.shift === undefined ? null : Number(row.shift);

    if (a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || quantity < 0) {
      warnings.add("Terdapat nilai negatif pada data sumber.");
    }

    // ST+Margin dibulatkan ke 3 desimal agar konsisten dengan nilai yang tampil di tabel.
    const stMargin = resolved.st === null ? null : round3(resolved.st);
    const productivity =
      stMargin !== null && productionMinutes > 0
        ? ((quantity * stMargin) / productionMinutes) * 100
        : 0;
    const efficiency = quantity > 0 ? productivity : 0;

    const createdAt =
      row.created_at instanceof Date
        ? toWireTimestamp(row.created_at)
        : (row.created_at as string | null);

    flat.push({
      date: createdAt ? createdAt.slice(0, 10) : "",
      operatorKey: opIdentity.key,
      operatorId,
      operatorName,
      machineKey: machineIdentity(resolved.namaMesin).key,
      machineName: resolved.namaMesin,
      workMinutes: menit,
      a,
      b,
      c,
      d,
      e,
      f,
      totalStop,
      productionMinutes,
      quantity,
      reject,
      rework,
      shift,
      stMargin,
      productivity: round3(productivity),
      efficiency: round3(efficiency),
    });
  }

  return { flat, warnings, complete, sourceCount: rows.length };
}
