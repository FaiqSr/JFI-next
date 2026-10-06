import { AppError } from "../http";
import { normalizeJobdesc } from "../utils";
import { toWireTimestamp } from "../timezone";
import * as repo from "./lhp-master.repo";
import { invalidateKodeIndex } from "./lhp.service";
import type { KodeWrite, MesinAliasWrite } from "../validation/lhp.schema";

/** LHP master domain service: KODE + mesin alias CRUD. */

export interface KodeKey {
  area: string;
  kode: string;
  sizeNorm: string;
  proses: string;
}

function normalizeKey(key: {
  area: string;
  kode: string;
  sizeNorm?: string;
  proses?: string;
}): KodeKey {
  return {
    area: key.area,
    kode: key.kode.trim(),
    sizeNorm: key.sizeNorm ?? "",
    proses: key.proses ?? "",
  };
}

function toKodeDto(row: Record<string, unknown>): Record<string, unknown> {
  return {
    area: row.area,
    kode: row.kode,
    sizeNorm: row.size_norm,
    proses: row.proses,
    namaMc: row.nama_mc,
    size: row.size,
    className: row.class_name,
    st: row.st === null || row.st === undefined ? null : Number(row.st),
    updatedAt: row.updated_at instanceof Date ? toWireTimestamp(row.updated_at) : row.updated_at,
  };
}

export async function listKode(params: {
  area: string;
  search?: string;
  page: number;
  pageSize: number;
}): Promise<{ data: Record<string, unknown>[]; total: number }> {
  const { rows, total } = await repo.listKode({
    area: params.area,
    search: params.search,
    limit: params.pageSize,
    offset: (params.page - 1) * params.pageSize,
  });
  return { data: rows.map(toKodeDto), total };
}

export async function createKode(input: KodeWrite): Promise<void> {
  const key = normalizeKey({
    area: input.area,
    kode: input.kode,
    sizeNorm: input.sizeNorm,
    proses: input.proses,
  });

  const existing = await repo.findKode(key);
  if (existing) {
    throw new AppError("A KODE row with the same area/kode/size_norm/proses already exists", 409);
  }

  await repo.insertKode({
    area: key.area,
    kode: key.kode,
    size_norm: key.sizeNorm,
    proses: key.proses,
    nama_mc: input.namaMc.trim(),
    size: (input.size ?? "").trim(),
    class_name: input.className === undefined ? null : input.className,
    st: input.st === undefined ? null : input.st,
  });
  invalidateKodeIndex(key.area);
}

export async function updateKode(
  keyInput: { area: string; kode: string; sizeNorm?: string; proses?: string },
  data: KodeWrite,
): Promise<void> {
  const key = normalizeKey(keyInput);
  const existing = await repo.findKode(key);
  if (!existing) throw new AppError("KODE record not found", 404);

  const newKey = normalizeKey({
    area: key.area, // area is never changed
    kode: data.kode,
    sizeNorm: data.sizeNorm,
    proses: data.proses,
  });

  // A collision only matters when the composite key actually changes; updating
  // other columns of the same row must not be reported as a duplicate.
  const keyChanged =
    newKey.kode !== key.kode || newKey.sizeNorm !== key.sizeNorm || newKey.proses !== key.proses;
  if (keyChanged) {
    const collision = await repo.findKode(newKey);
    if (collision) {
      throw new AppError("A KODE row with the same area/kode/size_norm/proses already exists", 409);
    }
  }

  const affected = await repo.updateKode(key, {
    new_kode: newKey.kode,
    new_size_norm: newKey.sizeNorm,
    new_proses: newKey.proses,
    nama_mc: data.namaMc.trim(),
    size: (data.size ?? "").trim(),
    class_name: data.className === undefined ? null : data.className,
    st: data.st === undefined ? null : data.st,
  });
  if (affected === 0) throw new AppError("KODE record not found", 404);
  invalidateKodeIndex(key.area);
}

export async function deleteKode(keyInput: {
  area: string;
  kode: string;
  sizeNorm?: string;
  proses?: string;
}): Promise<void> {
  const key = normalizeKey(keyInput);
  const affected = await repo.deleteKode(key);
  if (affected === 0) throw new AppError("KODE record not found", 404);
  invalidateKodeIndex(key.area);
}

/** Machine catalog for the entry Size autocomplete: `{ area, machines }`. */
export async function masterCatalog(area: string): Promise<{
  area: string;
  machines: { namaMc: string; sizes: string[] }[];
}> {
  const machines = await repo.masterCatalog(area);
  return { area, machines };
}

export async function listNamaMc(area: string): Promise<string[]> {
  return repo.distinctNamaMc(area);
}

export async function listJobdescOptions(area: string): Promise<string[]> {
  return repo.distinctJobdesc(area);
}

/* ─────────────────────────────── mesin alias ─────────────────────────────── */

function toAliasDto(row: Record<string, unknown>): Record<string, unknown> {
  return {
    area: row.area,
    jobdescNorm: row.jobdesc_norm,
    namaMc: row.nama_mc,
    updatedAt: row.updated_at instanceof Date ? toWireTimestamp(row.updated_at) : row.updated_at,
  };
}

export async function listAlias(params: {
  area: string;
  search?: string;
  page: number;
  pageSize: number;
}): Promise<{ data: Record<string, unknown>[]; total: number }> {
  const { rows, total } = await repo.listAlias({
    area: params.area,
    search: params.search,
    limit: params.pageSize,
    offset: (params.page - 1) * params.pageSize,
  });
  return { data: rows.map(toAliasDto), total };
}

export async function createAlias(input: MesinAliasWrite): Promise<void> {
  const jobdesc = input.jobdescNorm ?? input.jobdesc;
  if (!jobdesc) throw new AppError("jobdesc is required", 400);
  const jobdescNorm = normalizeJobdesc(jobdesc);

  const existing = await repo.findAlias(input.area, jobdescNorm);
  if (existing) {
    throw new AppError("A machine alias with the same area/jobdesc already exists", 409);
  }

  await repo.insertAlias({
    area: input.area,
    jobdescNorm,
    namaMc: (input.namaMc ?? "").trim(),
  });
  invalidateKodeIndex(input.area);
}

export async function updateAlias(
  keyInput: { area: string; jobdescNorm?: string; jobdesc?: string },
  data: MesinAliasWrite,
): Promise<void> {
  const oldJobdesc = keyInput.jobdescNorm ?? keyInput.jobdesc;
  if (!oldJobdesc) throw new AppError("key is required", 400);
  const oldNorm = normalizeJobdesc(oldJobdesc);

  const existing = await repo.findAlias(keyInput.area, oldNorm);
  if (!existing) throw new AppError("Machine alias record not found", 404);

  const newJobdesc = data.jobdescNorm ?? data.jobdesc;
  if (!newJobdesc) throw new AppError("jobdesc is required", 400);
  const newNorm = normalizeJobdesc(newJobdesc);

  if (newNorm !== oldNorm) {
    const collision = await repo.findAlias(keyInput.area, newNorm);
    if (collision) {
      throw new AppError("A machine alias with the same area/jobdesc already exists", 409);
    }
  }

  const affected = await repo.updateAlias(
    { area: keyInput.area, jobdescNorm: oldNorm },
    {
      jobdescNorm: newNorm,
      namaMc: (data.namaMc ?? "").trim(),
    },
  );
  if (affected === 0) throw new AppError("Machine alias record not found", 404);
  invalidateKodeIndex(keyInput.area);
}

export async function deleteAlias(keyInput: {
  area: string;
  jobdescNorm?: string;
  jobdesc?: string;
}): Promise<void> {
  const jobdesc = keyInput.jobdescNorm ?? keyInput.jobdesc;
  if (!jobdesc) throw new AppError("key is required", 400);
  const jobdescNorm = normalizeJobdesc(jobdesc);

  const affected = await repo.deleteAlias(keyInput.area, jobdescNorm);
  if (affected === 0) throw new AppError("Machine alias record not found", 404);
  invalidateKodeIndex(keyInput.area);
}
