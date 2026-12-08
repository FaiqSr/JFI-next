import type { Pagination } from "./auth";

export type LhpArea = "RING_1" | "RING_2" | "RING_3" | "SE";

/** Filter area laporan LHP: satu area tertentu atau `"ALL"` (seluruh area yang dapat diakses). */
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
