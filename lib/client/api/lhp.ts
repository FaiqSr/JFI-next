"use client";

import { buildQuery, getFlat } from "./http";
import type {
  EfficiencyResponse,
  EfficiencyView,
  LhpArea,
  LhpAreaSelection,
  LhpResponse,
  OeeHistoryResponse,
  OeeResponse,
} from "../types";

export async function getLhp(params: {
  area: LhpArea;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  shift?: number;
  page?: number;
  pageSize?: number;
}): Promise<LhpResponse> {
  return getFlat<LhpResponse>(
    `/api/cs/produksi/lhp${buildQuery({
      area: params.area,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      search: params.search,
      shift: params.shift,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 50,
    })}`,
  );
}

export async function getLhpExport(params: {
  area: LhpArea;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  shift?: number;
}): Promise<{ data: LhpResponse["data"]; summary: LhpResponse["summary"]; truncated: boolean }> {
  return getFlat(
    `/api/cs/produksi/lhp/export${buildQuery({
      area: params.area,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      search: params.search,
      shift: params.shift,
    })}`,
  );
}

export async function getEfficiency(params: {
  view: EfficiencyView;
  entity: "machine" | "operator";
  area: LhpArea;
  month?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
  entityKey?: string;
  machineKey?: string;
}): Promise<EfficiencyResponse> {
  return getFlat<EfficiencyResponse>(
    `/api/cs/produksi/lhp/efficiency/${params.view}${buildQuery({
      entity: params.entity,
      area: params.area,
      month: params.month,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      search: params.search,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
      entityKey: params.entityKey,
      machineKey: params.machineKey,
    })}`,
  );
}

export async function getOee(params: {
  area: LhpAreaSelection;
  month?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<OeeResponse> {
  return getFlat<OeeResponse>(
    `/api/cs/produksi/lhp/oee${buildQuery({
      area: params.area,
      month: params.month,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
    })}`,
  );
}

export async function getOeeHistory(params: {
  area: LhpAreaSelection;
  year: string;
  search?: string;
}): Promise<OeeHistoryResponse> {
  return getFlat<OeeHistoryResponse>(
    `/api/cs/produksi/lhp/oee/history${buildQuery({
      area: params.area,
      year: params.year,
      search: params.search,
    })}`,
  );
}
