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
    searchColumns: ["so_no", "product_name", "size"],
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
    searchColumns: ["so_no", "product_name", "size"],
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
    searchColumns: ["so_no", "product_name", "size"],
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
    searchColumns: ["so_no", "product_name", "type_product"],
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
 * Foreman role → production area scoping. A foreman may only read data belonging
 * to their own module/area (RING_1/2/3, SE, DJG, GNM). Foremen never receive
 * `lhp:read` or `lhp:master:*`, so they cannot access LHP/master data at all.
 */
export const FOREMAN_ROLE_TO_AREA: Record<string, ModuleCode> = {
  FOREMAN_RING_1: "RING_1",
  FOREMAN_RING_2: "RING_2",
  FOREMAN_RING_3: "RING_3",
  FOREMAN_SE: "SE",
  FOREMAN_DJG: "DJG",
  FOREMAN_GNM: "GNM",
};

export const ADMIN_ROLE_NAME = "ADMIN";

/** Shift derivation thresholds. */
export const SHIFT_BOUNDARIES = {
  SHIFT_1_START: 7 * 60,
  SHIFT_2_START: 15 * 60,
  SHIFT_3_START: 23 * 60,
} as const;

export const ST_MARGIN_DIVISOR = 1;
export const LHP_SUMMARY_CAP = 10_000;
export const LHP_EXPORT_CAP = 5_000;
export const LHP_BATCH_SIZE = 1_000;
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
