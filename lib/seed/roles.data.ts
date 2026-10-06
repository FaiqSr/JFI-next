/** Default roles — ported verbatim from auth-backend `role.model.ts`. */
export interface RoleSeed {
  name: string;
  description: string;
}

export const DEFAULT_ROLES: RoleSeed[] = [
  { name: "ADMIN", description: "Full system access and user management" },
  { name: "OPERATOR", description: "Daily operational access" },
];

export const ADMIN_ROLE_NAME = "ADMIN";
