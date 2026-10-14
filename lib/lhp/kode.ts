import { normalizeJobdesc, normalizeSize } from "../utils";

/**
 * Resolves a production entry to a master KODE row — a 1:1 port of
 * csServices `lib/lhp/kode.ts` (resolveKode).
 *
 * Match statuses, in priority order:
 *   OK        machine + size + process (step a), or SOLID process-first
 *   FALLBACK  machine + size (step b), or the machine's `*-NSTD` row, or a
 *             machine group with exactly one candidate (step c)
 *   AMBIGUOUS >1 candidate at any step (smallest kode picked deterministically)
 *   UNMATCHED machine unknown, or the machine group has no resolvable row
 *
 * Deliberately NOT implemented: picking the smallest kode for a whole machine
 * group. The reference returns UNMATCHED (`KODE_TIDAK_DITEMUKAN`) instead, so a
 * row is never silently attributed to an arbitrary size.
 *
 * Size matching is quote-tolerant: the trailing inch mark (`"`) is optional, so
 * a hand-typed `1` resolves to the master `1"` row instead of falling through to
 * `*-NSTD`. See `sizeVariants` — this lives here, not in `normalizeSize`, which
 * must stay byte-for-byte identical to the master seeder (`size_norm` join key).
 */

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
  /** Master `proses` (IR/OR/SOLID/…); `null` when the master row carries `''`. */
  proses: string | null;
  className: string | null;
  /** Master display size (not the normalized key). */
  size: string | null;
}

export interface KodeIndex {
  /** area -> (normalized job description -> master machine group). */
  aliasByNorm: Map<string, string>;
  /** Machine names **normalized** with `normalizeJobdesc`. */
  machineNames: Set<string>;
  /** Live master rows (blank machines removed). */
  rows: KodeMasterRow[];
  /** Live master rows grouped by normalized machine name. */
  rowsByMachine: Map<string, KodeMasterRow[]>;
}

/** Builds lookup indexes from master rows + alias rows for one area. */
export function buildKodeIndex(
  masterRows: KodeMasterRow[],
  aliasRows: MesinAliasRow[],
): KodeIndex {
  const aliasByNorm = new Map<string, string>();
  for (const alias of aliasRows) {
    // Draft rows (nama_mc = '') are ignored so they fall through to UNMATCHED.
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

/**
 * Extract the IR/OR process from a product name (word-boundary aware).
 * Returns `null` when neither is present — the caller decides on SOLID.
 */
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

/** A plant non-standard row (`*-NSTD` kode or a literal `NSTD` size). */
function isNonStandard(row: KodeMasterRow): boolean {
  return /-NSTD$/i.test(row.kode.trim()) || (row.size_norm ?? "").trim().toUpperCase() === "NSTD";
}

/**
 * Equivalent keys for a normalised size — the trailing inch mark (`"`) is
 * treated as optional so a hand-typed `1` still matches the master's `1"`.
 *
 * This is MATCHING-ONLY and deliberately kept out of `normalizeSize`, which
 * must stay byte-for-byte identical to the master seeder because `size_norm` is
 * the join key. Both sides of a comparison go through this helper, so
 * `1` ↔ `1"` collapse to the same key while genuinely different sizes
 * (`1` vs `1 1/2"`) stay distinct.
 *
 * Empty input yields `[""]` so a blank entry keeps matching blank master rows.
 */
export function sizeVariants(sizeNorm: string): string[] {
  const value = String(sizeNorm ?? "").trim();
  if (value === "") return [""];
  if (value.endsWith('"')) {
    const bare = value.slice(0, -1);
    return bare === "" ? [value] : [value, bare];
  }
  return [value, `${value}"`];
}

/** True when the entry size and a master `size_norm` denote the same size. */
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

/**
 * Pick a result from candidates: exactly one → `status`; more than one →
 * `AMBIGUOUS` with the smallest kode chosen deterministically; none → null.
 */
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
  // The entry catalog uses the master machine name (for example PRESS2), while
  // older rows use operator labels (for example P PRESS 2) — both sides are
  // normalized so "P. PRESS 2" and "P PRESS 2" resolve to the same group.
  const mc = aliasMc ?? (index.machineNames.has(normJob) ? normJob : undefined);
  if (!mc) return unmatched("MESIN_TIDAK_DIKENAL");

  const mcKey = normalizeJobdesc(mc);
  const rows = index.rowsByMachine.get(mcKey) ?? [];
  const sizeNorm = normalizeSize(entry.size);
  const proses = prosesFromProductName(entry.productName);

  // SOLID is decided by process BEFORE size: a SOLID product name resolves to
  // the machine's SOLID row regardless of the entered size.
  if (normalizeJobdesc(entry.productName ?? "") === "SOLID") {
    const solid = choose(
      rows.filter((row) => row.proses === "SOLID"),
      "OK",
    );
    if (solid) return solid;
  }

  // 1) Exact (mc, sizeNorm, proses).
  if (proses) {
    const exact = choose(
      rows.filter((row) => sizeMatches(sizeNorm, row.size_norm) && row.proses === proses),
      "OK",
    );
    if (exact) return exact;
  }

  // 2) (mc, sizeNorm) — a unique OR row wins, otherwise the size set.
  const sizeRows = rows.filter((row) => sizeMatches(sizeNorm, row.size_norm));
  const orRows = sizeRows.filter((row) => row.proses === "OR");
  const bySize = orRows.length === 1 ? toResolution(orRows[0], "FALLBACK") : choose(sizeRows, "FALLBACK");
  if (bySize) return bySize;

  // 3) Unknown size on a known machine → the machine's non-standard row
  //    (`P3-NSTD`), never a real size picked by smallest kode.
  const nstd = choose(rows.filter(isNonStandard), "FALLBACK");
  if (nstd) return nstd;

  // 4) (mc) only when it yields exactly one candidate.
  const only = choose(rows, "FALLBACK");
  if (only) return only;

  return unmatched("KODE_TIDAK_DITEMUKAN", mc);
}
