/** Shared client-side wire types (production = camelCase, auth = snake_case). */

export interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  role_id: number;
  role_name: string;
  permissions: string[];
  created_at?: string;
  updated_at?: string;
}

export interface Role {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  permissions: string[];
}

export interface Permission {
  id: number;
  code: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface DirectoryUser {
  id: number;
  username: string;
  full_name: string;
  role_name: string;
  is_active: boolean;
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

export interface AuthEnvelope<T> {
  status: number;
  data: T;
  message?: string;
  pagination?: Pagination;
}

export type ProductionModule =
  | "ring-satu"
  | "ring-dua"
  | "ring-tiga"
  | "djg"
  | "se"
  | "gnm";

export interface ProductionRecord extends Record<string, unknown> {
  id: number;
  namaOperator?: string;
  operatorId?: number | null;
  createdAt?: string;
}

export interface DashboardStats {
  totalRecords: number;
  totalFinishGood: number;
  totalNonProductiveMinutes: number;
  moduleCounts: Record<string, number>;
  nonProductiveBreakdown: {
    gantiOrderA: number;
    repairB: number;
    materialTungguC: number;
    operatorD: number;
    maintenanceE: number;
    checkingF: number;
  };
  topOperators: { name: string; operatorId: number | null; totalJobs: number; totalFg: number }[];
  topEfficiency: {
    name: string;
    operatorId: number | null;
    efficiency: number | null;
    productivity: number | null;
    timeEfficiency: number | null;
    workMinutes: number;
    productionMinutes: number;
    quantity: number;
    reject: number;
    totalStop: number;
    workDays: number;
  }[];
  recentActivities: {
    id: number;
    module: string;
    soNo: string | null;
    namaOperator: string;
    operatorId: number | null;
    productName: string | null;
    finishGood: number;
    timeStart: string | null;
    timeEnd: string | null;
    createdAt: string | null;
  }[];
}

/* ─────────────────────────────── LHP ─────────────────────────────── */

export type LhpArea = "RING_1" | "RING_2" | "RING_3" | "SE";

/** Area filter for LHP reports: one area, or `"ALL"` (every accessible area). */
export type LhpAreaSelection = LhpArea | "ALL";

export interface LhpRow {
  id: number;
  area: LhpArea;
  tanggal: string | null;
  shift: number | null;
  shiftSource: string | null;
  start: string | null;
  stop: string | null;
  soNo: string | null;
  operatorId: number | null;
  namaOperator: string | null;
  jobDescription: string | null;
  productName: string | null;
  materialType: string | null;
  size: string | null;
  class: string | null;
  thickness: string | null;
  kode: string | null;
  namaMesin: string | null;
  proses: string | null;
  prosesProduksi: string;
  orIr: string | null;
  className: string | null;
  matchStatus: string;
  matchReason: string | null;
  candidates: number;
  st: number | null;
  stMargin: number | null;
  qty: number;
  reject: number | null;
  a: number | null;
  b: number | null;
  c: number | null;
  d: number | null;
  e: number | null;
  f: number | null;
  totalStop: number;
  menit: number;
  jamKerja: number;
  jamProduksi: number;
  effProductionRatio: number;
  produktivitas: number;
  eff: number;
  materialNoted: string | null;
  notedJobdesc: string | null;
  notedSizeOdId: string | null;
  timeNote: string | null;
  noted: { jobdesc: string | null; material: string | null; sizeOdId: string | null };
  createdAt: string | null;
}

export interface LhpSummary {
  total: number;
  matched: number;
  fallback: number;
  ambiguous: number;
  unmatched: number;
  totalQty: number;
  totalStop: number;
  totalJamProduksi: number;
  avgEff: number | null;
}

export interface LhpResponse {
  data: LhpRow[];
  summary: LhpSummary;
  summaryCapped: boolean;
  truncated: boolean;
  pagination: Pagination;
}

/* ─────────────────────────────── efficiency ─────────────────────────────── */

export type EfficiencyEntity = "machine" | "operator";
export type EfficiencyView = "entities" | "daily" | "recap";

export interface EfficiencyMetrics {
  entityKey: string;
  name: string;
  identity: string;
  operatorId: number | null;
  date: string | null;
  machineKey: string | null;
  machineName: string | null;
  machineNames: string[];
  workMinutes: number;
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  totalStop: number;
  productionMinutes: number;
  quantity: number;
  reject: number;
  recondition: number;
  productivity: number | null;
  efficiency: number | null;
  timeEfficiency: number | null;
  capacity: number | null;
  workDays: number;
  operatorCount: number;
}

export interface EfficiencyResponse {
  data: EfficiencyMetrics[];
  summary: Omit<
    EfficiencyMetrics,
    "entityKey" | "name" | "identity" | "operatorId" | "date" | "machineKey" | "machineName" | "machineNames"
  >;
  metadata: unknown;
  pagination: Pagination;
  period: { dateFrom: string | null; dateTo: string | null; dateBasis: string };
  unit: string;
  complete: boolean;
  sourceCount: number;
  warnings: string[];
}

/* ─────────────────────────────── OEE ─────────────────────────────── */

/** Per-machine OEE aggregate. Times are minutes; ratios are percentages. */
export interface OeeRow {
  machineKey: string;
  machine: string;
  shiftCount: number;
  sourceCount: number;
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  totalStop: number;
  workMinutes: number;
  loadingTime: number;
  operatingTime: number;
  standardCycleTime: number | null;
  qtyProceed: number;
  reject: number;
  rework: number;
  totalScrap: number;
  productivity: number;
  availability: number;
  performance: number;
  quality: number;
  oee: number;
  alert: boolean;
}

export type OeeSummary = Omit<OeeRow, "machineKey" | "machine" | "shiftCount" | "sourceCount">;

export interface OeeAverage extends OeeSummary {
  machineCount: number;
}

export interface OeeResponse {
  data: OeeRow[];
  summary: OeeSummary;
  /** Rata-rata sederhana antar mesin; hanya tersedia bila ada mesin terukur. */
  average?: OeeAverage | null;
  area?: LhpArea | null;
  period: { dateFrom: string | null; dateTo: string | null; month: string | null; dateBasis: string };
  loadingMinutesPerShift: number;
  target: number;
  unit: string;
  complete: boolean;
  sourceCount: number;
  scanCap: number;
  warnings: string[];
}

/* ─────────────────────────────── masters ─────────────────────────────── */

export interface KodeLhpRow {
  area: LhpArea;
  kode: string;
  sizeNorm: string;
  proses: string;
  namaMc: string;
  size: string;
  className: string | null;
  st: number | null;
  updatedAt: string;
}

export interface MesinAliasRow {
  area: LhpArea;
  jobdescNorm: string;
  namaMc: string;
  updatedAt: string;
}
