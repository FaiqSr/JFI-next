/**
 * Area permission descriptors shared by server seeds and the admin UI.
 *
 * Each of the six production areas exposes rules in the shape
 * `production:<areaSlug>:<action>`: access, read, create, update, delete, manage.
 */
import {
  AREA_SLUGS,
  MODULE_CODES,
  PERMISSIONS,
  type AreaAction,
  type ModuleCode,
} from "../constants";

export interface PermissionSeedLike {
  code: string;
  description: string;
}

export const AREA_LABELS_PERMISSION: Record<ModuleCode, string> = {
  RING_1: "Ring 1",
  RING_2: "Ring 2",
  RING_3: "Ring 3",
  DJG: "Double Jacket Gasket",
  SE: "Sealing Element",
  GNM: "Gasket Non Metal",
};

const ACTION_LABELS: Record<AreaAction, string> = {
  access: "Access the dashboard page",
  read: "Read dashboard data",
  create: "Create production entries",
  update: "Update production entries",
  delete: "Delete production entries",
  manage: "Manage production data (implies create/update/delete)",
};

function codeOf(area: ModuleCode, action: AreaAction): string {
  return `production:${AREA_SLUGS[area]}:${action}`;
}

/** All area rule seeds, ordered area-major then action. */
export function areaPermissionCodes(): PermissionSeedLike[] {
  const rows: PermissionSeedLike[] = [];
  for (const area of MODULE_CODES) {
    for (const action of Object.keys(ACTION_LABELS) as AreaAction[]) {
      rows.push({
        code: codeOf(area, action),
        description: `${ACTION_LABELS[action]} — ${AREA_LABELS_PERMISSION[area]}`,
      });
    }
  }
  return rows;
}

/** The six rules that define full access to one area. */
export function areaAccessRuleCodes(area: ModuleCode): string[] {
  return (Object.keys(ACTION_LABELS) as AreaAction[]).map((action) => codeOf(area, action));
}

/** Re-export for callers that only need the dashboard gate. */
export const DASHBOARD_ACCESS = PERMISSIONS.DASHBOARD_ACCESS;
