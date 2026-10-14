import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { AppError } from "@/lib/http";
import { authenticate, enforceLhpArea, isAdminBypass, requirePermission, userAreas } from "@/lib/auth/guard";
import { LHP_SUMMARY_CAP, PERMISSIONS, OEE_LOADING_MINUTES, OEE_TARGET, LHP_AREAS, type LhpArea } from "@/lib/constants";
import { isValidDate, isValidMonth } from "@/lib/utils";
import { OEE_SCHEMA } from "@/lib/validation/lhp.schema";
import type { FlatRow } from "@/lib/lhp/efficiency";
import { buildFlat, resolvePeriod } from "@/lib/lhp/efficiency-report";
import { kodeIndexForArea } from "@/lib/lhp/lhp-row";
import { aggregateOee, summarizeOee } from "@/lib/lhp/oee";

/**
 * GET /api/cs/produksi/lhp/oee  (lhp:read + area scope, heavy)
 *
 * Rekap OEE per mesin untuk satu area pada satu periode, atau `area=ALL` untuk
 * menggabungkan seluruh area LHP yang boleh dibaca pemanggil. Periode memakai
 * `month=YYYY-MM` (bulanan) atau pasangan `dateFrom`/`dateTo` (rentang/tahunan).
 *
 * Semua angka diturunkan dari `FlatRow` yang sama dengan laporan efisiensi,
 * sehingga OEE dan efisiensi tidak pernah berbeda soal menit A–F, jam produksi,
 * atau hasil produksi.
 */

function validatePeriod(period: { from?: string; to?: string }): void {
  if (period.from && !isValidDate(period.from)) {
    throw new AppError("dateFrom must be a valid date in YYYY-MM-DD format", 400);
  }
  if (period.to && !isValidDate(period.to)) {
    throw new AppError("dateTo must be a valid date in YYYY-MM-DD format", 400);
  }
  if (period.from && period.to && period.from > period.to) {
    throw new AppError("dateFrom must not exceed dateTo", 400);
  }
}

/** Areas to aggregate: a single area, or every LHP area the caller may read. */
function resolveAreas(user: Parameters<typeof userAreas>[0], selected: string): LhpArea[] {
  const lhpAreas = [...LHP_AREAS] as LhpArea[];
  if (selected !== "ALL") return [selected as LhpArea];
  if (isAdminBypass(user)) return lhpAreas;
  const own = userAreas(user).filter((code): code is LhpArea => (LHP_AREAS as readonly string[]).includes(code));
  return own.length > 0 ? own : lhpAreas;
}

export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_READ);

    const query = OEE_SCHEMA.parse(Object.fromEntries(searchParams));
    enforceLhpArea(user, query.area);

    if (query.month && (query.dateFrom || query.dateTo)) {
      throw new AppError("month cannot be combined with dateFrom/dateTo", 400);
    }
    if (query.month && !isValidMonth(query.month)) {
      throw new AppError("month must be YYYY-MM", 400);
    }
    if (!query.month && !(query.dateFrom && query.dateTo)) {
      throw new AppError("Provide month or both dateFrom and dateTo", 400);
    }

    // `buildFlat` reuses the efficiency query shape; OEE ignores entity/page.
    // The area is filled per pass below (`area=ALL` merges several areas).
    const period = resolvePeriod({
      area: "RING_1",
      entity: "machine",
      month: query.month,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      page: 1,
      pageSize: 200,
    });
    validatePeriod(period);

    // `area=ALL` merges the areas the caller may read; a single area is one pass.
    const areas = resolveAreas(user, query.area);
    const flat: FlatRow[] = [];
    const warnings: string[] = [];
    let complete = true;
    let sourceCount = 0;

    for (const area of areas) {
      const index = await kodeIndexForArea(area);
      const result = await buildFlat(
        {
          area,
          entity: "machine",
          month: query.month,
          dateFrom: query.dateFrom,
          dateTo: query.dateTo,
          page: 1,
          pageSize: 200,
        },
        period,
        { index },
      );
      flat.push(...result.flat);
      warnings.push(...result.warnings);
      complete = complete && result.complete;
      sourceCount += result.sourceCount;
    }

    const machineRows = aggregateOee(flat);
    const summary = summarizeOee(flat);

    return jsonResponse(
      {
        data: machineRows,
        summary,
        area: query.area === "ALL" ? null : query.area,
        areas,
        period: {
          dateFrom: period.from ?? null,
          dateTo: period.to ?? null,
          month: query.month ?? null,
          dateBasis: "created_at",
        },
        loadingMinutesPerShift: OEE_LOADING_MINUTES,
        target: OEE_TARGET,
        unit: "minutes",
        complete,
        sourceCount,
        scanCap: LHP_SUMMARY_CAP,
        warnings: [...new Set(warnings)],
      },
      200,
    );
  },
  { envelope: "cs", heavy: true },
);

export const runtime = "nodejs";
