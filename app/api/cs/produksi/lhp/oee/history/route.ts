import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { authenticate, enforceLhpArea, isAdminBypass, requirePermission, userAreas } from "@/lib/auth/guard";
import { LHP_SUMMARY_CAP, PERMISSIONS, OEE_TARGET, LHP_AREAS, type LhpArea } from "@/lib/constants";
import { OEE_HISTORY_SCHEMA } from "@/lib/validation/lhp.schema";
import type { FlatRow } from "@/lib/lhp/efficiency";
import { buildFlat } from "@/lib/lhp/efficiency-report";
import { kodeIndexForArea } from "@/lib/lhp/lhp-row";
import { aggregateOeeHistory } from "@/lib/lhp/oee";

function resolveAreas(user: Parameters<typeof userAreas>[0], selected: string): LhpArea[] {
  const lhpAreas = [...LHP_AREAS] as LhpArea[];
  if (selected !== "ALL") return [selected as LhpArea];
  if (isAdminBypass(user)) return lhpAreas;
  const own = userAreas(user).filter((code): code is LhpArea =>
    (LHP_AREAS as readonly string[]).includes(code),
  );
  return own.length > 0 ? own : lhpAreas;
}

export const GET = withApi(
  async ({ req, searchParams }) => {
    const user = authenticate(req);
    requirePermission(user, PERMISSIONS.LHP_READ);

    const query = OEE_HISTORY_SCHEMA.parse(Object.fromEntries(searchParams));
    enforceLhpArea(user, query.area);

    const yearNum = Number(query.year);
    const dateFrom = `${query.year}-01-01`;
    const dateTo = `${query.year}-12-31`;
    const period = { from: dateFrom, to: dateTo, month: null };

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
          dateFrom,
          dateTo,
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

    const data = aggregateOeeHistory(flat, yearNum, query.search);

    return jsonResponse(
      {
        data,
        year: query.year,
        area: query.area === "ALL" ? null : query.area,
        areas,
        target: OEE_TARGET,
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
