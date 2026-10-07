/** Default roles — one role per access tier (rule-based, not area-based). */
export interface RoleSeed {
  name: string;
  description: string;
}

export const DEFAULT_ROLES: RoleSeed[] = [
  { name: "ADMIN", description: "Full system access and user management" },
  { name: "OPERATOR", description: "Daily operational access" },
  {
    name: "FOREMAN",
    description:
      "Foreman — dashboard access; per-area rules (production:<area>:access/read/create/update/delete/manage) are granted per user",
  },
];

export const ADMIN_ROLE_NAME = "ADMIN";
export const FOREMAN_ROLE_NAME = "FOREMAN";
