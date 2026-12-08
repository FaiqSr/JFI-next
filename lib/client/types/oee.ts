import type { LhpArea } from "./lhp";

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

export interface OeeHistoryPoint {
  month: string;
  label: string;
  oee: number;
  availability: number;
  performance: number;
  quality: number;
  sourceCount: number;
}

export interface OeeHistoryResponse {
  data: OeeHistoryPoint[];
  year: string;
  area?: LhpArea | null;
  target: number;
  complete: boolean;
  sourceCount: number;
  scanCap: number;
  warnings: string[];
}

export interface OeeResponse {
  data: OeeRow[];
  summary: OeeSummary;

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
