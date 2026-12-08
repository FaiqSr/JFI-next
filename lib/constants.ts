export const MODULE_KEYS = ["ring1", "ring2", "ring3", "djg", "se", "gnm"] as const;
export type ModuleKey = (typeof MODULE_KEYS)[number];

export const MODULE_SLUGS = ["ring-satu", "ring-dua", "ring-tiga", "djg", "se", "gnm"] as const;
export type ModuleSlug = (typeof MODULE_SLUGS)[number];

export const MODULE_CODES = ["RING_1", "RING_2", "RING_3", "DJG", "SE", "GNM"] as const;
export type ModuleCode = (typeof MODULE_CODES)[number];

export const LHP_AREAS = ["RING_1", "RING_2", "RING_3", "SE"] as const;
export type LhpArea = (typeof LHP_AREAS)[number];

export interface ModuleConfig {
  key: ModuleKey;
  slug: ModuleSlug;
  code: ModuleCode;
  table: string;

  label: string;
  isLhp: boolean;
  hasShift: boolean;
  hasStops: boolean;

  hasProductName: boolean;
  fgColumn: "finish_good_fg" | "fg";
  rejectColumn: "reject" | null;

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

export function moduleBySlugOrThrow(slug: string): ModuleConfig {
  const mod = moduleBySlug(slug);
  if (!mod) throw new Error(`Unknown module: ${slug}`);
  return mod;
}

export const NONE_OPTION = "Tidak Ada Pilihan";
export function isNone(value: string | null | undefined): boolean {
  if (!value) return true;
  return value.trim().toUpperCase() === NONE_OPTION.toUpperCase();
}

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

export function areaPermission(code: ModuleCode, action: AreaAction): string {
  return `production:${AREA_SLUGS[code]}:${action}`;
}

export function areaPermissionCodes(code: ModuleCode): string[] {
  return AREA_ACTIONS.map((action) => areaPermission(code, action));
}

export function allAreaPermissionCodes(): string[] {
  return MODULE_CODES.flatMap((code) => areaPermissionCodes(code));
}

export function permittedAreas(permissions: string[]): ModuleCode[] {
  return MODULE_CODES.filter((code) =>
    AREA_ACTIONS.some((action) => permissions.includes(areaPermission(code, action))),
  );
}

export function hasAreaPermission(
  permissions: string[],
  code: ModuleCode,
  action: AreaAction,
): boolean {
  return permissions.includes(areaPermission(code, action));
}

export const ADMIN_ROLE_NAME = "ADMIN";
export const FOREMAN_ROLE_NAME = "FOREMAN";

export const SHIFT_BOUNDARIES = {
  SHIFT_1_START: 7 * 60,
  SHIFT_2_START: 15 * 60,
  SHIFT_3_START: 23 * 60,
} as const;

export const ST_MARGIN_DIVISOR = 1;

export const OEE_LOADING_MINUTES = 455;
export const OEE_TARGET = 85;
export const LHP_SUMMARY_CAP = 10_000;
export const LHP_EXPORT_CAP = 5_000;
export const LHP_BATCH_SIZE = 1_000;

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
