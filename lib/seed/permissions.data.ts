/** Default permissions + role assignments — ported verbatim from auth-backend. */

import { AREA_LABELS_PERMISSION, areaPermissionCodes } from "./areas.data";
export { AREA_LABELS_PERMISSION };

export interface PermissionSeed {
  code: string;
  description: string;
}

export const DEFAULT_PERMISSIONS: PermissionSeed[] = [
  { code: "production:entry:access", description: "Access the production entry site" },
  { code: "production:entry:create", description: "Create production entries" },
  { code: "production:entry:delete", description: "Delete production entries" },
  { code: "production:entry:update", description: "Update production entries" },
  { code: "dashboard:access", description: "Access the dashboard" },
  {
    code: "lhp:read",
    description: "Read LHP production reports (Laporan Hasil Produksi) and efficiency recaps",
  },
  { code: "lhp:master:read", description: "Read LHP master data (kode LHP & job desc alias)" },
  { code: "lhp:master:manage", description: "Manage LHP master data (kode LHP & job desc alias)" },
  { code: "users:manage", description: "Manage users and user permission overrides" },
  { code: "roles:manage", description: "Manage roles and role permissions" },
  { code: "users:read", description: "Read the user directory for cross-service lookups" },
  ...areaPermissionCodes(),
];

export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  ADMIN: DEFAULT_PERMISSIONS.map((p) => p.code),
  OPERATOR: ["production:entry:access", "production:entry:create"],
  // Foreman: dashboard entry only. Per-area rules are granted per user via
  // overrides, so the role itself carries no area access.
  FOREMAN: ["dashboard:access"],
};

/** Permission codes explicitly removed from legacy DBs (allow-list, never live codes). */
export const ORPHANED_PERMISSION_CODES: string[] = [
  "cs:access",
  "cs:import:upload",
  "cs:import:verify",
  "cs:import:send",
  "cs:dispatch",
  "cs:foreman:assign",
  "cs:qc:approve",
  "cs:task:read",
  "cs:office-tools",
  "production:task:assignee",
  "production:task:work",
  "permissions:manage",
];
