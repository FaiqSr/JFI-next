"use client";

import { getFlat, mutateJson, buildQuery, type PostOutcome } from "./http";
import type { Paginated, ProductionModule, ProductionRecord } from "../types";

export async function postData(
  endpoint: ProductionModule | string,
  payload: unknown,
): Promise<PostOutcome> {
  return mutateJson(`/api/cs/produksi/${endpoint}`, "POST", payload, {
    defaultSuccess: "Data berhasil disimpan",
    defaultError: "Gagal menyimpan",
    forbiddenMessage: "Akun Anda tidak berhak mengisi data ini.",
  });
}

export async function putData(
  module: ProductionModule,
  id: number,
  payload: unknown,
): Promise<PostOutcome> {
  return mutateJson(`/api/cs/produksi/${module}/${id}`, "PUT", payload, {
    defaultSuccess: "Data berhasil disimpan",
    defaultError: "Gagal menyimpan",
  });
}

export async function deleteRecord(module: ProductionModule, id: number): Promise<PostOutcome> {
  return mutateJson(`/api/cs/produksi/${module}/${id}`, "DELETE", undefined, {
    defaultSuccess: "Data berhasil dihapus",
    defaultError: "Gagal menghapus",
  });
}

export async function listModule(
  module: ProductionModule,
  params: {
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    jobDesc?: string[];
    shift?: number;
    hasReject?: boolean;
    productName?: string[];
    page?: number;
    pageSize?: number;
  },
): Promise<Paginated<ProductionRecord>> {
  return getFlat<Paginated<ProductionRecord>>(
    `/api/cs/produksi/${module}${buildQuery({
      search: params.search,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      jobDesc: params.jobDesc,
      shift: params.shift,
      hasReject: params.hasReject ? "1" : undefined,
      productName: params.productName,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 15,
    })}`,
  );
}

export async function getRecentHistory(params: {
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}): Promise<Paginated<ProductionRecord>> {
  return getFlat<Paginated<ProductionRecord>>(
    `/api/cs/produksi/recent-history/me${buildQuery({
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 15,
    })}`,
  );
}

export async function getModuleExport(
  module: ProductionModule,
  params: {
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    jobDesc?: string[];
    shift?: number;
    hasReject?: boolean;
    productName?: string[];
  },
): Promise<{ data: ProductionRecord[]; truncated: boolean }> {
  return getFlat<{ data: ProductionRecord[]; truncated: boolean }>(
    `/api/cs/produksi/${module}/export${buildQuery({
      search: params.search,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      jobDesc: params.jobDesc,
      shift: params.shift,
      hasReject: params.hasReject ? "1" : undefined,
      productName: params.productName,
    })}`,
  );
}
