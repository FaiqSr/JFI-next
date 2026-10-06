import { prisma } from "../prisma";
import type { KodeMasterRow, MesinAliasRow } from "./kode";

/** LHP master repository: cs_kode_lhp + cs_mesin_alias. */

/**
 * The master tables keep their snake_case shape because `kode.ts` (the fidelity
 * port) reads these fields by name. Prisma returns camelCase, so rows are
 * converted at this boundary.
 */
function toSnakeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const snake = key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
    out[snake] = value;
  }
  return out;
}

/** All active KODE rows for one area (excludes the hidden seed_meta row). */
export async function kodeByArea(area: string): Promise<KodeMasterRow[]> {
  const rows = await prisma.csKodeLhp.findMany({
    where: { area, source: { not: "seed_meta" }, isActive: true },
  });
  return rows.map((r) => toSnakeRow(r as Record<string, unknown>)) as unknown as KodeMasterRow[];
}

export async function listKode(params: {
  area: string;
  search?: string;
  limit: number;
  offset: number;
}): Promise<{ rows: Record<string, unknown>[]; total: number }> {
  const where: Record<string, unknown> = { area: params.area, source: { not: "seed_meta" } };
  if (params.search) {
    where.OR = [
      { kode: { contains: params.search } },
      { sizeNorm: { contains: params.search } },
      { proses: { contains: params.search } },
      { namaMc: { contains: params.search } },
      { size: { contains: params.search } },
      { className: { contains: params.search } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.csKodeLhp.count({ where }),
    prisma.csKodeLhp.findMany({
      where,
      orderBy: [{ namaMc: "asc" }, { kode: "asc" }],
      take: params.limit,
      skip: params.offset,
    }),
  ]);

  return { rows: rows.map((r) => toSnakeRow(r as Record<string, unknown>)), total };
}

export async function findKode(key: {
  area: string;
  kode: string;
  sizeNorm: string;
  proses: string;
}): Promise<Record<string, unknown> | null> {
  const row = await prisma.csKodeLhp.findUnique({
    where: {
      area_kode_sizeNorm_proses: {
        area: key.area,
        kode: key.kode,
        sizeNorm: key.sizeNorm,
        proses: key.proses,
      },
    },
  });
  return row ? toSnakeRow(row as Record<string, unknown>) : null;
}

export async function insertKode(values: Record<string, unknown>): Promise<void> {
  await prisma.csKodeLhp.create({
    data: {
      area: values.area as string,
      kode: values.kode as string,
      sizeNorm: (values.size_norm as string) ?? "",
      proses: (values.proses as string) ?? "",
      namaMc: values.nama_mc as string,
      size: (values.size as string) ?? "",
      className: (values.class_name as string | null) ?? null,
      st: (values.st as number | null) ?? null,
      source: "manual",
      isActive: values.is_active === undefined ? true : Boolean(values.is_active),
    },
  });
}

/**
 * Updates a KODE row. The composite primary key includes `kode`, `size_norm` and
 * `proses`, so changing any of them is a delete+insert inside a transaction.
 */
export async function updateKode(
  key: { area: string; kode: string; sizeNorm: string; proses: string },
  values: Record<string, unknown>,
): Promise<number> {
  const compound = {
    area: key.area,
    kode: key.kode,
    sizeNorm: key.sizeNorm,
    proses: key.proses,
  };

  const next = {
    kode: (values.new_kode as string) ?? key.kode,
    sizeNorm: (values.new_size_norm as string) ?? key.sizeNorm,
    proses: (values.new_proses as string) ?? key.proses,
    namaMc: values.nama_mc as string,
    size: (values.size as string) ?? "",
    className: (values.class_name as string | null) ?? null,
    st: (values.st as number | null) ?? null,
    isActive: values.is_active === undefined ? true : Boolean(values.is_active),
    source: "manual",
  };

  const keyChanged =
    next.kode !== key.kode || next.sizeNorm !== key.sizeNorm || next.proses !== key.proses;
  if (!keyChanged) {
    const res = await prisma.csKodeLhp.updateMany({
      where: compound,
      data: {
        namaMc: next.namaMc,
        size: next.size,
        className: next.className,
        st: next.st,
        isActive: next.isActive,
        source: next.source,
      },
    });
    return res.count;
  }

  const existing = await prisma.csKodeLhp.findUnique({
    where: { area_kode_sizeNorm_proses: compound },
  });
  if (!existing) return 0;

  await prisma.$transaction(async (tx) => {
    await tx.csKodeLhp.delete({ where: { area_kode_sizeNorm_proses: compound } });
    await tx.csKodeLhp.create({
      data: { area: key.area, ...next },
    });
  });
  return 1;
}

export async function deleteKode(key: {
  area: string;
  kode: string;
  sizeNorm: string;
  proses: string;
}): Promise<number> {
  // `source <> 'seed_meta'` guard: never delete the hidden seed marker row.
  const res = await prisma.csKodeLhp.deleteMany({
    where: {
      area: key.area,
      kode: key.kode,
      sizeNorm: key.sizeNorm,
      proses: key.proses,
      source: { not: "seed_meta" },
    },
  });
  return res.count;
}

export async function distinctNamaMc(area: string): Promise<string[]> {
  const rows = await prisma.csKodeLhp.findMany({
    where: { area, source: { not: "seed_meta" }, namaMc: { not: "" } },
    select: { namaMc: true },
    distinct: ["namaMc"],
    orderBy: { namaMc: "asc" },
  });
  return rows.map((r) => r.namaMc);
}

/* ─────────────────────────────── mesin alias ─────────────────────────────── */

export async function aliasByArea(area: string): Promise<MesinAliasRow[]> {
  const rows = await prisma.csMesinAlias.findMany({
    where: { area },
    select: { area: true, jobdescNorm: true, namaMc: true, isConfirmed: true },
  });
  return rows.map((r) => ({
    area: r.area,
    jobdesc_norm: r.jobdescNorm,
    nama_mc: r.namaMc,
    is_confirmed: r.isConfirmed ? 1 : 0,
  })) as unknown as MesinAliasRow[];
}

export async function listAlias(params: {
  area: string;
  search?: string;
  limit: number;
  offset: number;
}): Promise<{ rows: Record<string, unknown>[]; total: number }> {
  const where: Record<string, unknown> = { area: params.area };
  if (params.search) {
    where.OR = [
      { jobdescNorm: { contains: params.search } },
      { namaMc: { contains: params.search } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.csMesinAlias.count({ where }),
    prisma.csMesinAlias.findMany({
      where,
      orderBy: { jobdescNorm: "asc" },
      take: params.limit,
      skip: params.offset,
    }),
  ]);

  return { rows: rows.map((r) => toSnakeRow(r as Record<string, unknown>)), total };
}

export async function findAlias(
  area: string,
  jobdescNorm: string,
): Promise<Record<string, unknown> | null> {
  const row = await prisma.csMesinAlias.findUnique({
    where: { area_jobdescNorm: { area, jobdescNorm } },
  });
  return row ? toSnakeRow(row as Record<string, unknown>) : null;
}

export async function insertAlias(values: {
  area: string;
  jobdescNorm: string;
  namaMc: string;
  isConfirmed: boolean;
}): Promise<void> {
  await prisma.csMesinAlias.create({
    data: {
      area: values.area,
      jobdescNorm: values.jobdescNorm,
      namaMc: values.namaMc,
      isConfirmed: values.isConfirmed,
    },
  });
}

/**
 * Updates an alias. The primary key includes `jobdesc_norm`, so renaming it is a
 * delete+insert inside a transaction.
 */
export async function updateAlias(
  key: { area: string; jobdescNorm: string },
  values: { jobdescNorm: string; namaMc: string; isConfirmed: boolean },
): Promise<number> {
  if (values.jobdescNorm === key.jobdescNorm) {
    const res = await prisma.csMesinAlias.updateMany({
      where: { area: key.area, jobdescNorm: key.jobdescNorm },
      data: { namaMc: values.namaMc, isConfirmed: values.isConfirmed },
    });
    return res.count;
  }

  const existing = await prisma.csMesinAlias.findUnique({
    where: { area_jobdescNorm: { area: key.area, jobdescNorm: key.jobdescNorm } },
  });
  if (!existing) return 0;

  await prisma.$transaction(async (tx) => {
    await tx.csMesinAlias.delete({
      where: { area_jobdescNorm: { area: key.area, jobdescNorm: key.jobdescNorm } },
    });
    await tx.csMesinAlias.create({
      data: {
        area: key.area,
        jobdescNorm: values.jobdescNorm,
        namaMc: values.namaMc,
        isConfirmed: values.isConfirmed,
      },
    });
  });
  return 1;
}

export async function deleteAlias(area: string, jobdescNorm: string): Promise<number> {
  const res = await prisma.csMesinAlias.deleteMany({ where: { area, jobdescNorm } });
  return res.count;
}

export async function distinctJobdesc(area: string): Promise<string[]> {
  const rows = await prisma.csMesinAlias.findMany({
    where: { area, jobdescNorm: { not: "" } },
    select: { jobdescNorm: true },
    distinct: ["jobdescNorm"],
    orderBy: { jobdescNorm: "asc" },
  });
  return rows.map((r) => r.jobdescNorm);
}

/** Machine + size catalog used for the entry Size autocomplete. */
export async function masterCatalog(
  area: string,
): Promise<{ namaMc: string; sizes: string[] }[]> {
  const rows = await prisma.csKodeLhp.findMany({
    where: {
      area,
      source: { not: "seed_meta" },
      isActive: true,
      namaMc: { not: "" },
      size: { not: "" },
      sizeNorm: { not: "", notIn: ["NSTD"] },
      NOT: { namaMc: { contains: "-NSTD" } },
    },
    select: { namaMc: true, size: true },
    orderBy: { namaMc: "asc" },
  });

  const byMachine = new Map<string, Set<string>>();
  for (const row of rows) {
    const set = byMachine.get(row.namaMc) ?? new Set<string>();
    set.add(row.size);
    byMachine.set(row.namaMc, set);
  }

  return [...byMachine.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([namaMc, sizes]) => ({ namaMc, sizes: sortSizes([...sizes]) }));
}

/** Sort sizes numerically (falls back to lexical for non-numeric). */
function sortSizes(sizes: string[]): string[] {
  return sizes.sort((a, b) => {
    const na = Number.parseFloat(a);
    const nb = Number.parseFloat(b);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return a.localeCompare(b);
  });
}
