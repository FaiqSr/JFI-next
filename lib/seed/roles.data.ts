/** Default roles — ported verbatim from auth-backend `role.model.ts`. */
export interface RoleSeed {
  name: string;
  description: string;
}

export const DEFAULT_ROLES: RoleSeed[] = [
  { name: "ADMIN", description: "Full system access and user management" },
  { name: "OPERATOR", description: "Daily operational access" },
  { name: "FOREMAN_RING_1", description: "Foreman Ring 1 — dashboard access scoped to area Ring 1" },
  { name: "FOREMAN_RING_2", description: "Foreman Ring 2 — dashboard access scoped to area Ring 2" },
  { name: "FOREMAN_RING_3", description: "Foreman Ring 3 — dashboard access scoped to area Ring 3" },
  { name: "FOREMAN_SE", description: "Foreman Sealing Element — dashboard access scoped to area SE" },
  { name: "FOREMAN_DJG", description: "Foreman Double Jacket Gasket — dashboard access scoped to area DJG" },
  { name: "FOREMAN_GNM", description: "Foreman Gasket Non Metal — dashboard access scoped to area GNM" },
];

export const ADMIN_ROLE_NAME = "ADMIN";
