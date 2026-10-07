/** Default permissions + role assignments — ported verbatim from auth-backend. */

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
];

export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  ADMIN: DEFAULT_PERMISSIONS.map((p) => p.code),
  OPERATOR: ["production:entry:access", "production:entry:create"],
  // Foremen: dashboard-only. No LHP / master / settings / entry permissions —
  // their data scope is limited to their own area via role->area mapping.
  FOREMAN_RING_1: ["dashboard:access"],
  FOREMAN_RING_2: ["dashboard:access"],
  FOREMAN_RING_3: ["dashboard:access"],
  FOREMAN_SE: ["dashboard:access"],
  FOREMAN_DJG: ["dashboard:access"],
  FOREMAN_GNM: ["dashboard:access"],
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
