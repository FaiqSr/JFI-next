/**
 * Shared domain constants (modules, areas, permission codes).
 * Ported 1:1 from the legacy services.
 */

export const MODULE_KEYS = ["ring1", "ring2", "ring3", "djg", "se", "gnm"] as const;
export type ModuleKey = (typeof MODULE_KEYS)[number];

/** URL segment used in `/api/cs/produksi/{segment}`. */
export const MODULE_SLUGS = ["ring-satu", "ring-dua", "ring-tiga", "djg", "se", "gnm"] as const;
export type ModuleSlug = (typeof MODULE_SLUGS)[number];

/** DB stats `module` filter values (uppercase). */
export const MODULE_CODES = ["RING_1", "RING_2", "RING_3", "DJG", "SE", "GNM"] as const;
export type ModuleCode = (typeof MODULE_CODES)[number];

/** LHP report areas (DJG & GNM are deliberately excluded). */
export const LHP_AREAS = ["RING_1", "RING_2", "RING_3", "SE"] as const;
export type LhpArea = (typeof LHP_AREAS)[number];

export interface ModuleConfig {
  key: ModuleKey;
  slug: ModuleSlug;
  code: ModuleCode;
  table: string;
  /** Human label used in messages: "Ring Satu data created successfully". */
  label: string;
  isLhp: boolean;
  hasShift: boolean;
  hasStops: boolean;
  /** Ring 1/2/3 & DJG have `product_name`; SE & GNM do not. */
  hasProductName: boolean;
  fgColumn: "finish_good_fg" | "fg";
  rejectColumn: "reject" | null;
  /** Columns searched by the list endpoint `search` param. */
  searchColumns: string[];
}

export const MODULES: Record<ModuleKey, ModuleConfig> = {
  ring1: {
    key: "ring1",
    slug: "ring-satu",
    code: "RING_1",
    table: "tbl_ring_satu",
    label: "Ring Satu",
    isLhp: true,
    hasShift: true,
    hasStops: true,
    hasProductName: true,
    fgColumn: "finish_good_fg",
    rejectColumn: "reject",
    searchColumns: ["so_no", "job_description", "product_name", "size"],
  },
  ring2: {
    key: "ring2",
    slug: "ring-dua",
    code: "RING_2",
    table: "tbl_ring_dua",
    label: "Ring Dua",
    isLhp: true,
    hasShift: true,
    hasStops: true,
    hasProductName: true,
    fgColumn: "finish_good_fg",
    rejectColumn: "reject",
    searchColumns: ["so_no", "job_description", "product_name", "size"],
  },
  ring3: {
    key: "ring3",
    slug: "ring-tiga",
    code: "RING_3",
    table: "tbl_ring_tiga",
    label: "Ring Tiga",
    isLhp: true,
    hasShift: true,
    hasStops: true,
    hasProductName: true,
    fgColumn: "finish_good_fg",
    rejectColumn: "reject",
    searchColumns: ["so_no", "job_description", "product_name", "size"],
  },
  djg: {
    key: "djg",
    slug: "djg",
    code: "DJG",
    table: "tbl_djg",
    label: "Double Jacket Gasket",
    isLhp: false,
    hasShift: false,
    hasStops: false,
    hasProductName: true,
    fgColumn: "fg",
    rejectColumn: null,
    searchColumns: ["so_no", "job_description", "product_name", "type_product"],
  },
  se: {
    key: "se",
    slug: "se",
    code: "SE",
    table: "tbl_se",
    label: "Sealing Element",
    isLhp: true,
    hasShift: true,
    hasStops: true,
    hasProductName: false,
    fgColumn: "finish_good_fg",
    rejectColumn: "reject",
    searchColumns: ["so_no", "job_description", "size"],
  },
  gnm: {
    key: "gnm",
    slug: "gnm",
    code: "GNM",
    table: "tbl_gnm",
    label: "Gasket Non Metal",
    isLhp: false,
    hasShift: true,
    hasStops: true,
    hasProductName: false,
    fgColumn: "finish_good_fg",
    rejectColumn: "reject",
    searchColumns: ["so_no", "job_description", "size"],
  },
};

export const MODULE_ORDER: ModuleKey[] = ["ring1", "ring2", "ring3", "djg", "se", "gnm"];

export function moduleBySlug(slug: string): ModuleConfig | null {
  return MODULE_ORDER.map((k) => MODULES[k]).find((m) => m.slug === slug) ?? null;
}

export function moduleByCode(code: ModuleCode): ModuleConfig {
  return MODULE_ORDER.map((k) => MODULES[k]).find((m) => m.code === code)!;
}

/**
 * Resolves a module by its URL slug, throwing instead of returning null.
 * Used by the shared route factories, which must fail fast on an unknown slug.
 */
export function moduleBySlugOrThrow(slug: string): ModuleConfig {
  const mod = moduleBySlug(slug);
  if (!mod) throw new Error(`Unknown module: ${slug}`);
  return mod;
}

/** Sentinel option forcing a companion note field. Must match byte-for-byte. */
export const NONE_OPTION = "Tidak Ada Pilihan";
export function isNone(value: string | null | undefined): boolean {
  if (!value) return true;
  return value.trim().toUpperCase() === NONE_OPTION.toUpperCase();
}

/** Permission codes. */
export const PERMISSIONS = {
  PRODUCTION_ENTRY_ACCESS: "production:entry:access",
  PRODUCTION_ENTRY_CREATE: "production:entry:create",
  PRODUCTION_ENTRY_DELETE: "production:entry:delete",
  PRODUCTION_ENTRY_UPDATE: "production:entry:update",
  DASHBOARD_ACCESS: "dashboard:access",
  LHP_READ: "lhp:read",
  LHP_MASTER_READ: "lhp:master:read",
  LHP_MASTER_MANAGE: "lhp:master:manage",
  USERS_MANAGE: "users:manage",
  ROLES_MANAGE: "roles:manage",
  USERS_READ: "users:read",
} as const;

/**
 * Rule-based production access (one role `FOREMAN`, many per-area rules).
 *
 * Every area owns a slug used to build its permission codes:
 * `production:<areaSlug>:<action>`. A user may be granted any subset of these
 * rules through role permissions or per-user overrides. `access` gates the
 * dashboard route, `read` gates dashboard data reads, and `create` / `update` /
 * `delete` / `manage` gate the matching mutations (`manage` is an aggregate that
 * implies all mutations for the area).
 */
export const AREA_SLUGS = {
  RING_1: "ring-1",
  RING_2: "ring-2",
  RING_3: "ring-3",
  DJG: "djg",
  SE: "se",
  GNM: "gnm",
} as const satisfies Record<ModuleCode, string>;

export type AreaAction = "access" | "read" | "create" | "update" | "delete" | "manage";
export const AREA_ACTIONS: AreaAction[] = [
  "access",
  "read",
  "create",
  "update",
  "delete",
  "manage",
];

/** `production:ring-1:access` etc. */
export function areaPermission(code: ModuleCode, action: AreaAction): string {
  return `production:${AREA_SLUGS[code]}:${action}`;
}

/** All permission codes for one area (access + CRUD + manage). */
export function areaPermissionCodes(code: ModuleCode): string[] {
  return AREA_ACTIONS.map((action) => areaPermission(code, action));
}

/** Every area permission code in the system. */
export function allAreaPermissionCodes(): string[] {
  return MODULE_CODES.flatMap((code) => areaPermissionCodes(code));
}

/** Areas the user can reach the dashboard for (has any `:<action>` rule). */
export function permittedAreas(permissions: string[]): ModuleCode[] {
  return MODULE_CODES.filter((code) =>
    AREA_ACTIONS.some((action) => permissions.includes(areaPermission(code, action))),
  );
}

/** True when the user holds the specific rule for the area. */
export function hasAreaPermission(
  permissions: string[],
  code: ModuleCode,
  action: AreaAction,
): boolean {
  return permissions.includes(areaPermission(code, action));
}

export const ADMIN_ROLE_NAME = "ADMIN";
export const FOREMAN_ROLE_NAME = "FOREMAN";

/** Shift derivation thresholds. */
export const SHIFT_BOUNDARIES = {
  SHIFT_1_START: 7 * 60,
  SHIFT_2_START: 15 * 60,
  SHIFT_3_START: 23 * 60,
} as const;

export const ST_MARGIN_DIVISOR = 1;
/**
 * OEE report thresholds.
 *
 * `OEE_LOADING_MINUTES` is the available time for ONE shift: 480 mnt dikurangi
 * coffee break 15 mnt dan cleaning rutin 10 mnt. Shift 1 & 2 memakai angka yang
 * sama. Preventive minutes (kolom E — Maintenance) mengurangi loading time ini.
 */
export const OEE_LOADING_MINUTES = 455;
export const OEE_TARGET = 85;
export const LHP_SUMMARY_CAP = 10_000;
export const LHP_EXPORT_CAP = 5_000;
export const LHP_BATCH_SIZE = 1_000;
/** Max rows a single production-area Excel export returns. */
export const AREA_EXPORT_CAP = 5_000;
export const ALL_DATA_MAX_PAGE_SIZE = 100;
export const SEED_CHUNK_SIZE = 500;
export const KODE_LHP_PROSES_MAX_CHARS = 30;
export const KODE_LHP_ST_PRECISION = 10;
export const KODE_LHP_ST_SCALE = 6;

export const ERROR_MESSAGES = {
  DUP_ENTRY: "Resource already exists (duplicate entry)",
  FK: "Resource is in use or referenced",
  INTERNAL: "Internal server error",
} as const;
