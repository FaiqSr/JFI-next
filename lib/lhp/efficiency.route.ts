import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { authenticate, enforceLhpArea, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { parseEfficiencyQuery, type EfficiencyView } from "@/lib/lhp/efficiency";
import { buildEfficiency } from "@/lib/lhp/efficiency.service";

/** Factory for the three heavy efficiency endpoints. */
export function efficiencyRoute(view: EfficiencyView) {
  return withApi(
    async ({ req, searchParams }) => {
      const user = authenticate(req);
      requirePermission(user, PERMISSIONS.LHP_READ);

      const query = parseEfficiencyQuery(searchParams, view);
      enforceLhpArea(user, query.area);

      const report = await buildEfficiency(query, view);
      return jsonResponse(report, 200);
    },
    { envelope: "cs", heavy: true },
  );
}
