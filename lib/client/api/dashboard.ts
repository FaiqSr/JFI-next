"use client";

import { buildQuery, getFlat } from "./http";
import type { DashboardStats, ProductionRecord } from "../types";

export async function getStats(params: {
  dateFrom?: string;
  dateTo?: string;
  module?: string;
}): Promise<DashboardStats> {
  const body = await getFlat<{ data: DashboardStats }>(
    `/api/cs/produksi/dashboard/stats${buildQuery({
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      module: params.module,
    })}`,
  );
  return body.data;
}

export async function getAllData(params: {
  module?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  data: Record<string, ProductionRecord[]>;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  totals: Record<string, number>;
}> {
  return getFlat(
    `/api/cs/produksi/dashboard/all-data${buildQuery({
      module: params.module,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 15,
    })}`,
  );
}
