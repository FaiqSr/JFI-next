import type { LhpArea } from "@/lib/constants";

export type EntityKind = "machine" | "operator";
export type EfficiencyView = "entities" | "daily" | "recap";

export interface EfficiencyQuery {
  area: LhpArea;
  entity: EntityKind;
  month?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page: number;
  pageSize: number;
  entityKey?: string;
  machineKey?: string;
}

export interface OperatorIdentity {
  key: string;
  identity: "id" | "legacy" | "unknown";
}

export interface FlatRow {
  date: string;
  operatorKey: string;
  operatorId: number | null;
  operatorName: string;
  machineKey: string;
  machineName: string | null;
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
  /** Kolom H — hanya dimiliki DJG (`rework`); seluruh area LHP bernilai 0. */
  rework: number;
  /** Nomor shift (1/2/3), atau null jika tidak tercatat. */
  shift: number | null;
  /** ST + margin (menit/unit) dari master KODE, null jika belum terpetakan. */
  stMargin: number | null;
  productivity: number;
  efficiency: number;
}

export interface Totals {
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
  /** Kolom H — hanya ada pada schema DJG; bernilai 0 untuk area LHP. */
  rework: number;
  recondition: number;
  productivity: number | null;
  efficiency: number | null;
  timeEfficiency: number | null;
  capacity: number | null;
  workDays: number;
  operatorCount: number;
}

export interface EfficiencyMetricsRow {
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

export interface EfficiencyReport {
  data: EfficiencyMetricsRow[];
  summary: Omit<
    EfficiencyMetricsRow,
    "entityKey" | "name" | "identity" | "operatorId" | "date" | "machineKey" | "machineName" | "machineNames"
  >;
  metadata: unknown;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  period: { dateFrom: string | null; dateTo: string | null; dateBasis: string };
  unit: "minutes";
  complete: boolean;
  sourceCount: number;
  warnings: string[];
}
