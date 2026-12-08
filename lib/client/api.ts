"use client";

import { ApiError, authedFetch, buildQuery } from "./http";
import type {
  DashboardStats,
  EfficiencyResponse,
  EfficiencyView,
  KodeLhpRow,
  LhpArea,
  LhpAreaSelection,
  LhpResponse,
  MesinAliasRow,
  OeeResponse,
  Paginated,
  ProductionModule,
  ProductionRecord,
} from "./types";

/**
 * CS API client. The CS envelope is FLAT (no `status` wrapper) — do not unify
 * with the auth envelope. Production payloads are camelCase.
 */

async function getFlat<T>(path: string): Promise<T> {
  const res = await authedFetch(path);
  if (!res) throw new ApiError(401, "Sesi berakhir. Silakan masuk kembali.");
  const body = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!res.ok) {
    throw new ApiError(res.status, body?.message ?? `Gagal (HTTP ${res.status})`);
  }
  return body as T;
}

export interface PostResult {
  ok: true;
  message: string;
}

export interface PostFailure {
  ok: false;
  error: string;
  details?: string;
  unauthorized?: boolean;
}

export type PostOutcome = PostResult | PostFailure;

/** Submit helper matching the entry client's `postData` contract exactly. */
export async function postData(endpoint: ProductionModule | string, payload: unknown): Promise<PostOutcome> {
  let res: Response | null;
  try {
    res = await authedFetch(`/api/cs/produksi/${endpoint}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, error: "Tidak dapat terhubung ke server. Cek koneksi." };
  }

  if (!res) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali.", unauthorized: true };
  }

  const body = (await res.json().catch(() => null)) as { message?: string; errors?: { field?: string; message?: string }[] } | null;

  if (res.status === 401) {
    return { ok: false, error: body?.message ?? "Sesi berakhir. Silakan masuk kembali.", unauthorized: true };
  }
  if (res.status === 403) {
    return { ok: false, error: body?.message ?? "Akun Anda tidak berhak mengisi data ini." };
  }
  if (res.ok) {
    return { ok: true, message: body?.message ?? "Data berhasil disimpan" };
  }
  if (res.status === 400 && Array.isArray(body?.errors)) {
    return {
      ok: false,
      error: body?.message ?? "Validasi gagal",
      details: body.errors
        .map((e) => e.message ?? "")
        .filter(Boolean)
        .join("; "),
    };
  }
  return { ok: false, error: body?.message ?? `Gagal menyimpan (HTTP ${res.status})` };
}

/** PUT helper for the dashboard's edit flow. */
export async function putData(module: ProductionModule, id: number, payload: unknown): Promise<PostOutcome> {
  let res: Response | null;
  try {
    res = await authedFetch(`/api/cs/produksi/${module}/${id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, error: "Tidak dapat terhubung ke server. Cek koneksi." };
  }
  if (!res) return { ok: false, error: "Sesi berakhir. Silakan masuk kembali.", unauthorized: true };

  const body = (await res.json().catch(() => null)) as { message?: string; errors?: { field?: string; message?: string }[] } | null;
  if (res.ok) return { ok: true, message: body?.message ?? "Data berhasil disimpan" };
  if (res.status === 400 && Array.isArray(body?.errors)) {
    return {
      ok: false,
      error: body?.message ?? "Validasi gagal",
      details: body.errors
        .map((e) => e.message ?? "")
        .filter(Boolean)
        .join("; "),
    };
  }
  return { ok: false, error: body?.message ?? `Gagal menyimpan (HTTP ${res.status})` };
}

export async function deleteRecord(module: ProductionModule, id: number): Promise<PostOutcome> {
  let res: Response | null;

  try {
    res = await authedFetch(`/api/cs/produksi/${module}/${id}`, { method: "DELETE" });
  } catch {
    return { ok: false, error: "Tidak dapat terhubung ke server. Cek koneksi." };
  }

  if (!res) return { ok: false, error: "Sesi berakhir. Silakan masuk kembali.", unauthorized: true };
  
  const body = (await res.json().catch(() => null)) as { message?: string } | null;
  
  if (res.ok) return { ok: true, message: body?.message ?? "Data berhasil dihapus" };
  
  return { ok: false, error: body?.message ?? `Gagal menghapus (HTTP ${res.status})` };
}

/* ─────────────────────────────── lists ─────────────────────────────── */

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
 * Full-area export feed (`GET /api/cs/produksi/{module}/export`). Returns every
 * row for the active filter up to the server cap, plus a `truncated` flag when
 * the cap clipped the result.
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

/* ─────────────────────────────── dashboard ─────────────────────────────── */

export async function getStats(params: { dateFrom?: string; dateTo?: string; module?: string }): Promise<DashboardStats> {
  const body = await getFlat<{ data: DashboardStats }>(
    `/api/cs/produksi/dashboard/stats${buildQuery({
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      module: params.module,
    })}`,
  );
  return body.data;
}

export async function getAllData(params: { module?: string; page?: number; pageSize?: number }): Promise<{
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

/* ─────────────────────────────── LHP ─────────────────────────────── */

export async function getLhp(params: {
  area: LhpArea;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<LhpResponse> {
  return getFlat<LhpResponse>(
    `/api/cs/produksi/lhp${buildQuery({
      area: params.area,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      search: params.search,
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
}): Promise<{ data: LhpResponse["data"]; summary: LhpResponse["summary"]; truncated: boolean }> {
  return getFlat(
    `/api/cs/produksi/lhp/export${buildQuery({
      area: params.area,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      search: params.search,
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

/** OEE rekap per mesin untuk satu area atau semua area (bulanan atau rentang tanggal). */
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

/* ─────────────────────────────── masters ─────────────────────────────── */

export async function getMasterCatalog(area: LhpArea): Promise<{ area: string; machines: { namaMc: string; sizes: string[] }[] } | null> {
  try {
    return await getFlat(`/api/cs/produksi/lhp/master-catalog${buildQuery({ area })}`);
  } catch {
    return null;
  }
}

export async function getJobdescOptions(area: LhpArea): Promise<string[] | null> {
  try {
    const body = await getFlat<{ data: string[] }>(`/api/cs/produksi/lhp/master/jobdesc-options${buildQuery({ area })}`);
    return body.data ?? null;
  } catch {
    return null;
  }
}

export async function getNamaMc(area: LhpArea): Promise<string[]> {
  const body = await getFlat<{ data: string[] }>(`/api/cs/produksi/lhp/master/nama-mc${buildQuery({ area })}`);
  return body.data ?? [];
}

export async function listKode(params: { area: LhpArea; search?: string; page?: number; pageSize?: number }): Promise<Paginated<KodeLhpRow>> {
  return getFlat<Paginated<KodeLhpRow>>(
    `/api/cs/produksi/lhp/master/kode${buildQuery({
      area: params.area,
      search: params.search,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 25,
    })}`,
  );
}

export async function createKode(payload: Record<string, unknown>): Promise<PostOutcome> {
  return writeJson("/api/cs/produksi/lhp/master/kode", "POST", payload);
}

export async function updateKode(key: Record<string, unknown>, data: Record<string, unknown>): Promise<PostOutcome> {
  return writeJson("/api/cs/produksi/lhp/master/kode", "PUT", { key, data });
}

export async function deleteKode(key: Record<string, unknown>): Promise<PostOutcome> {
  return writeJson("/api/cs/produksi/lhp/master/kode", "DELETE", key);
}

export async function listMesinAlias(params: {
  area: LhpArea;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<Paginated<MesinAliasRow>> {
  return getFlat<Paginated<MesinAliasRow>>(
    `/api/cs/produksi/lhp/master/mesin-alias${buildQuery({
      area: params.area,
      search: params.search,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 25,
    })}`,
  );
}

export async function createMesinAlias(payload: Record<string, unknown>): Promise<PostOutcome> {
  return writeJson("/api/cs/produksi/lhp/master/mesin-alias", "POST", payload);
}

export async function updateMesinAlias(key: Record<string, unknown>, data: Record<string, unknown>): Promise<PostOutcome> {
  return writeJson("/api/cs/produksi/lhp/master/mesin-alias", "PUT", { key, data });
}

export async function deleteMesinAlias(key: Record<string, unknown>): Promise<PostOutcome> {
  return writeJson("/api/cs/produksi/lhp/master/mesin-alias", "DELETE", key);
}

async function writeJson(path: string, method: string, payload: unknown): Promise<PostOutcome> {
  let res: Response | null;
  try {
    res = await authedFetch(path, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, error: "Tidak dapat terhubung ke server. Cek koneksi." };
  }
  if (!res) return { ok: false, error: "Sesi berakhir. Silakan masuk kembali.", unauthorized: true };
  const body = (await res.json().catch(() => null)) as { message?: string; errors?: { field?: string; message?: string }[] } | null;
  if (res.ok) return { ok: true, message: body?.message ?? "Berhasil disimpan" };
  if (res.status === 400 && Array.isArray(body?.errors)) {
    return {
      ok: false,
      error: body?.message ?? "Validasi gagal",
      details: body.errors
        .map((e) => e.message ?? "")
        .filter(Boolean)
        .join("; "),
    };
  }
  return { ok: false, error: body?.message ?? `Gagal (HTTP ${res.status})` };
}
