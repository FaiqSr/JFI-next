import { normalizeJobdesc, normalizeSize } from "../utils";

export interface KodeMasterRow {
  area: string;
  kode: string;
  size_norm: string;
  proses: string;
  nama_mc: string;
  size: string;
  class_name: string | null;
  st: number | null;
}

export interface MesinAliasRow {
  area: string;
  jobdesc_norm: string;
  nama_mc: string;
}

export interface ResolvedKode {
  kode: string | null;
  namaMesin: string | null;
  matchStatus: "OK" | "FALLBACK" | "AMBIGUOUS" | "UNMATCHED";
  reason: string | null;
  candidates: number;
  st: number | null;
  sizeNorm: string | null;

  proses: string | null;
  className: string | null;

  size: string | null;
}

export interface KodeIndex {

  aliasByNorm: Map<string, string>;

  machineNames: Set<string>;

  rows: KodeMasterRow[];

  rowsByMachine: Map<string, KodeMasterRow[]>;
}

export function buildKodeIndex(
  masterRows: KodeMasterRow[],
  aliasRows: MesinAliasRow[],
): KodeIndex {
  const aliasByNorm = new Map<string, string>();
  for (const alias of aliasRows) {

    if (!alias.nama_mc) continue;
    aliasByNorm.set(alias.jobdesc_norm, alias.nama_mc);
  }

  const machineNames = new Set<string>();
  const rows: KodeMasterRow[] = [];
  const rowsByMachine = new Map<string, KodeMasterRow[]>();
  for (const row of masterRows) {
    if (!row.nama_mc || row.nama_mc.trim() === "") continue;
    const machineKey = normalizeJobdesc(row.nama_mc);
    machineNames.add(machineKey);
    rows.push(row);
    const machineRows = rowsByMachine.get(machineKey);
    if (machineRows) machineRows.push(row);
    else rowsByMachine.set(machineKey, [row]);
  }

  return { aliasByNorm, machineNames, rows, rowsByMachine };
}

export function prosesFromProductName(
  productName: string | null | undefined,
): "IR" | "OR" | null {
  const text = String(productName ?? "").toUpperCase();
  const hasIR = /(?:^|[^A-Z])IR(?:[^A-Z]|$)/.test(text);
  const hasOR = /(?:^|[^A-Z])OR(?:[^A-Z]|$)/.test(text);
  if (hasOR) return "OR";
  if (hasIR) return "IR";
  return null;
}

function isNonStandard(row: KodeMasterRow): boolean {
  return /-NSTD$/i.test(row.kode.trim()) || (row.size_norm ?? "").trim().toUpperCase() === "NSTD";
}

export function sizeVariants(sizeNorm: string): string[] {
  const value = String(sizeNorm ?? "").trim();
  if (value === "") return [""];
  if (value.endsWith('"')) {
    const bare = value.slice(0, -1);
    return bare === "" ? [value] : [value, bare];
  }
  return [value, `${value}"`];
}

function sizeMatches(entrySizeNorm: string, rowSizeNorm: string): boolean {
  const entry = sizeVariants(entrySizeNorm);
  const row = new Set(sizeVariants(rowSizeNorm));
  return entry.some((variant) => row.has(variant));
}

function toResolution(row: KodeMasterRow, matchStatus: ResolvedKode["matchStatus"]): ResolvedKode {
  return {
    kode: row.kode,
    namaMesin: row.nama_mc,
    matchStatus,
    reason: null,
    candidates: 1,
    st: row.st === null || row.st === undefined ? null : Number(row.st),
    sizeNorm: row.size_norm ?? "",
    proses: row.proses === "" ? null : row.proses,
    className: row.class_name ?? null,
    size: row.size ?? "",
  };
}

function choose(candidates: KodeMasterRow[], status: ResolvedKode["matchStatus"]): ResolvedKode | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return toResolution(candidates[0], status);
  const sorted = [...candidates].sort((a, b) =>
    a.kode < b.kode ? -1 : a.kode > b.kode ? 1 : 0,
  );
  return {
    ...toResolution(sorted[0], "AMBIGUOUS"),
    reason: "LEBIH_DARI_SATU_KANDIDAT",
    candidates: candidates.length,
  };
}

function unmatched(reason: string, namaMesin: string | null = null): ResolvedKode {
  return {
    kode: null,
    namaMesin,
    matchStatus: "UNMATCHED",
    reason,
    candidates: 0,
    st: null,
    sizeNorm: null,
    proses: null,
    className: null,
    size: null,
  };
}

export interface ResolveInput {
  jobDescription: string | null | undefined;
  size: string | null | undefined;
  productName: string | null | undefined;
}

export function resolveKode(entry: ResolveInput, index: KodeIndex): ResolvedKode {
  const normJob = normalizeJobdesc(entry.jobDescription ?? "");

  const aliasMc = normJob === "" ? undefined : index.aliasByNorm.get(normJob);

  const mc = aliasMc ?? (index.machineNames.has(normJob) ? normJob : undefined);
  if (!mc) return unmatched("MESIN_TIDAK_DIKENAL");

  const mcKey = normalizeJobdesc(mc);
  const rows = index.rowsByMachine.get(mcKey) ?? [];
  const sizeNorm = normalizeSize(entry.size);
  const proses = prosesFromProductName(entry.productName);

  if (normalizeJobdesc(entry.productName ?? "") === "SOLID") {
    const solid = choose(
      rows.filter((row) => row.proses === "SOLID"),
      "OK",
    );
    if (solid) return solid;
  }

  if (proses) {
    const exact = choose(
      rows.filter((row) => sizeMatches(sizeNorm, row.size_norm) && row.proses === proses),
      "OK",
    );
    if (exact) return exact;
  }

  const sizeRows = rows.filter((row) => sizeMatches(sizeNorm, row.size_norm));
  const orRows = sizeRows.filter((row) => row.proses === "OR");
  const bySize = orRows.length === 1 ? toResolution(orRows[0], "FALLBACK") : choose(sizeRows, "FALLBACK");
  if (bySize) return bySize;

  const nstd = choose(rows.filter(isNonStandard), "FALLBACK");
  if (nstd) return nstd;

  const only = choose(rows, "FALLBACK");
  if (only) return only;

  return unmatched("KODE_TIDAK_DITEMUKAN", mc);
}
