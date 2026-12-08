"use client";

import { getFlat, mutateJson, buildQuery, type PostOutcome } from "./http";
import type { Paginated, ProductionModule, ProductionRecord } from "../types";

/** Mengirim entri produksi baru dari form `/entry`. */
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

/** Memperbarui satu entri produksi dari modal edit dashboard. */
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

/** Menghapus satu entri produksi dari tabel dashboard. */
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

/**
 * Mengambil seluruh baris sesuai filter aktif untuk ekspor Excel (dibatasi `AREA_EXPORT_CAP`),
 * beserta flag `truncated` bila hasil terpotong batas server.
 */
export async function getModuleExport(
  module: ProductionModule,
  params: { search?: string; dateFrom?: string; dateTo?: string; jobDesc?: string[] },
): Promise<{ data: ProductionRecord[]; truncated: boolean }> {
  return getFlat<{ data: ProductionRecord[]; truncated: boolean }>(
    `/api/cs/produksi/${module}/export${buildQuery({
      search: params.search,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      jobDesc: params.jobDesc,
    })}`,
  );
}
