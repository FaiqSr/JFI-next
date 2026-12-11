"use client";

import { buildQuery, getFlat, mutateJson, type PostOutcome } from "./http";
import type { KodeLhpRow, LhpArea, MesinAliasRow, Paginated } from "../types";

export async function getMasterCatalog(
  area: LhpArea,
): Promise<{ area: string; machines: { namaMc: string; sizes: string[] }[] } | null> {
  try {
    return await getFlat(`/api/cs/produksi/lhp/master-catalog${buildQuery({ area })}`);
  } catch {
    return null;
  }
}

export async function getJobdescOptions(area: LhpArea): Promise<string[] | null> {
  try {
    const body = await getFlat<{ data: string[] }>(
      `/api/cs/produksi/lhp/master/jobdesc-options${buildQuery({ area })}`,
    );
    return body.data ?? null;
  } catch {
    return null;
  }
}

export async function getNamaMc(area: LhpArea): Promise<string[]> {
  const body = await getFlat<{ data: string[] }>(
    `/api/cs/produksi/lhp/master/nama-mc${buildQuery({ area })}`,
  );
  return body.data ?? [];
}

export async function listKode(params: {
  area: LhpArea;
  search?: string;
  namaMc?: string;
  hasSt?: "yes" | "no";
  page?: number;
  pageSize?: number;
}): Promise<Paginated<KodeLhpRow>> {
  return getFlat<Paginated<KodeLhpRow>>(
    `/api/cs/produksi/lhp/master/kode${buildQuery({
      area: params.area,
      search: params.search,
      namaMc: params.namaMc,
      hasSt: params.hasSt,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 25,
    })}`,
  );
}

export async function createKode(payload: Record<string, unknown>): Promise<PostOutcome> {
  return mutateJson("/api/cs/produksi/lhp/master/kode", "POST", payload);
}

export async function updateKode(
  key: Record<string, unknown>,
  data: Record<string, unknown>,
): Promise<PostOutcome> {
  return mutateJson("/api/cs/produksi/lhp/master/kode", "PUT", { key, data });
}

export async function deleteKode(key: Record<string, unknown>): Promise<PostOutcome> {
  return mutateJson("/api/cs/produksi/lhp/master/kode", "DELETE", key);
}

export async function listMesinAlias(params: {
  area: LhpArea;
  search?: string;
  namaMc?: string;
  status?: "mapped" | "draft";
  page?: number;
  pageSize?: number;
}): Promise<Paginated<MesinAliasRow>> {
  return getFlat<Paginated<MesinAliasRow>>(
    `/api/cs/produksi/lhp/master/mesin-alias${buildQuery({
      area: params.area,
      search: params.search,
      namaMc: params.namaMc,
      status: params.status,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 25,
    })}`,
  );
}

export async function createMesinAlias(payload: Record<string, unknown>): Promise<PostOutcome> {
  return mutateJson("/api/cs/produksi/lhp/master/mesin-alias", "POST", payload);
}

export async function updateMesinAlias(
  key: Record<string, unknown>,
  data: Record<string, unknown>,
): Promise<PostOutcome> {
  return mutateJson("/api/cs/produksi/lhp/master/mesin-alias", "PUT", { key, data });
}

export async function deleteMesinAlias(key: Record<string, unknown>): Promise<PostOutcome> {
  return mutateJson("/api/cs/produksi/lhp/master/mesin-alias", "DELETE", key);
}
