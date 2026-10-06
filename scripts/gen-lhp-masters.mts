/**
 * LHP master-KODE seed generator.
 *
 * Parses the four tab-separated plant exports vendored at
 * `lib/seed/data/lhp-masters/` (se.txt, ring1.txt, ring2.txt, ring3.txt) and
 * regenerates `lib/seed/kode-lhp.data.ts` with the REAL master rows, plus a
 * conflict log at `lib/seed/data/lhp-masters/duplicates.txt`.
 *
 * Run: npx tsx scripts/gen-lhp-masters.mts
 *
 * Ported from the legacy `csServices/tools/gen-lhp-masters.mjs`. The size
 * normalisation is intentionally NOT duplicated here — it imports
 * `normalizeSize`/`normalizeJobdesc` from `lib/utils.ts` so the generator and
 * the runtime resolver cannot drift apart (that drift silently breaks every
 * `size_norm` lookup).
 *
 * Column layout (per source export — NOT uniform):
 *   ring*.txt : 0=kode  1=nama_mc  2=size  3=class  4=proses  5=st
 *   se.txt    : 0=kode  1=nama_mc  2=size  3=class  4=st      (no proses)
 *
 * Parse rules:
 *   - skip blank / whitespace-only lines
 *   - skip the first non-empty line when it is a title (contains no tab)
 *   - skip the column-header line (kode === "KODE")
 *   - skip rows without a kode
 *   - dedupe by (area, kode, size_norm, proses), last wins
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeSize, normalizeJobdesc } from "../lib/utils";
import { MESIN_ALIAS_SOURCE } from "../lib/seed/mesin-alias.source";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const MASTERS = join(ROOT, "lib", "seed", "data", "lhp-masters");
const SEED_OUT = join(ROOT, "lib", "seed", "kode-lhp.data.ts");
const ALIAS_OUT = join(ROOT, "lib", "seed", "mesin-alias.data.ts");

type Area = "SE" | "RING_1" | "RING_2" | "RING_3";

const AREAS: { area: Area; file: string; kind: "ring" | "se" }[] = [
  { area: "SE", file: "se.txt", kind: "se" },
  { area: "RING_1", file: "ring1.txt", kind: "ring" },
  { area: "RING_2", file: "ring2.txt", kind: "ring" },
  { area: "RING_3", file: "ring3.txt", kind: "ring" },
];

/** Stable presentation/iteration order. */
const reportOrder: Area[] = ["SE", "RING_1", "RING_2", "RING_3"];

interface SeedRow {
  area: Area;
  kode: string;
  sizeNorm: string;
  proses: string;
  namaMc: string;
  size: string;
  className: string | null;
  st: number | null;
}

/** trim + collapse internal whitespace. */
function collapse(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

/** collapse + UPPERCASE. */
function cleanText(value: unknown): string {
  return collapse(value).toUpperCase();
}

/** nama_mc / proses normalisation incl. the documented source typos. */
function cleanProses(value: unknown): string {
  return cleanText(value)
    .replace(/0R\b/g, "OR")
    .replace(/SRATED/g, "SERATED");
}

/** "0,81" -> 0.81, "" -> null, " 1,16 " -> 1.16. */
function parseSt(value: unknown): number | null {
  const text = collapse(value).replace(",", ".");
  if (text === "") return null;
  const num = Number(text);
  return Number.isFinite(num) ? num : null;
}

function parseArea({ area, file, kind }: (typeof AREAS)[number]): SeedRow[] {
  const raw = readFileSync(join(MASTERS, file), "utf8");
  const lines = raw.split(/\r?\n/);
  const rows: SeedRow[] = [];
  let seenFirst = false;

  for (const line of lines) {
    if (line.trim() === "") continue;

    if (!seenFirst) {
      seenFirst = true;
      if (!line.includes("\t")) continue; // title line, not data
    }

    const cells = line.split("\t");
    const kode = cleanText(cells[0] ?? "");
    if (kode === "" || kode === "KODE") continue; // empty / column header

    const namaMc = cleanProses(cells[1] ?? "");
    // Section headings in the source spreadsheet are padded with tabs and carry
    // a label in the kode column with every other cell empty (e.g. "EFF POWER
    // PRESS", "EFF-GERINDA", "W2-NPR"). A real master row always has a machine,
    // so an empty namaMc means the line is a heading, not data.
    if (namaMc === "") continue;

    const size = cleanText(cells[2] ?? "");
    const className = collapse(cells[3] ?? "");
    const proses = kind === "ring" ? cleanProses(cells[4] ?? "") : "";
    const st = kind === "ring" ? parseSt(cells[5] ?? "") : parseSt(cells[4] ?? "");

    rows.push({
      area,
      kode,
      sizeNorm: normalizeSize(size),
      proses,
      namaMc,
      size,
      className: className === "" ? null : className,
      st,
    });
  }
  return rows;
}

/* ─────────────────────────────── column guard ─────────────────────────────── */

/**
 * Declared widths of `cs_kode_lhp` (lib/migrate-schema.ts). An overlong value
 * does not fail at write time — it aborts container boot with ER_DATA_TOO_LONG
 * (1406) inside the seed insert — so fail here instead.
 */
const SEED_COLUMN_WIDTHS: Record<keyof Omit<SeedRow, "st">, number> = {
  area: 10,
  kode: 40,
  sizeNorm: 60,
  proses: 30,
  namaMc: 60,
  size: 60,
  className: 60,
};

/* ─────────────────────────────── run ─────────────────────────────── */

const allRows: SeedRow[] = [];
const conflicts: { key: string; previous: SeedRow; next: SeedRow }[] = [];
const stats: { area: Area; rows: number; unique: number }[] = [];

for (const spec of AREAS) {
  const rows = parseArea(spec);
  const byKey = new Map<string, SeedRow>();
  for (const row of rows) {
    const key = `${row.area}\u0000${row.kode}\u0000${row.sizeNorm}\u0000${row.proses}`;
    const previous = byKey.get(key);
    if (previous) conflicts.push({ key, previous, next: row });
    byKey.set(key, row); // last wins
  }
  const unique = [...byKey.values()];
  stats.push({ area: spec.area, rows: rows.length, unique: unique.length });
  allRows.push(...unique);
}

const totalRows = stats.reduce((acc, s) => acc + s.rows, 0);
const totalUnique = stats.reduce((acc, s) => acc + s.unique, 0);
const totalConflicts = totalRows - totalUnique;

const overflows: { area: string; kode: string; field: string; value: string; max: number }[] = [];
for (const row of allRows) {
  for (const [field, max] of Object.entries(SEED_COLUMN_WIDTHS)) {
    const value = row[field as keyof SeedRow];
    if (value == null) continue;
    if (String(value).length > max) {
      overflows.push({ area: row.area, kode: row.kode, field, value: String(value), max });
    }
  }
}
if (overflows.length > 0) {
  console.error(`FATAL: ${overflows.length} seed value(s) exceed the cs_kode_lhp column width:`);
  for (const o of overflows) {
    console.error(`  [${o.area}] ${o.kode} ${o.field}=${JSON.stringify(o.value)} (${o.value.length} > ${o.max})`);
  }
  console.error("Widen the column in lib/migrate-schema.ts and SEED_COLUMN_WIDTHS above.");
  process.exit(1);
}

/* ─────────────────────────────── duplicates.txt ─────────────────────────────── */

const conflictLines = [
  "# LHP master KODE conflicts — rows sharing (area, kode, size_norm, proses).",
  "# The LAST row wins in the seed; the superseded row(s) are listed below.",
  `# generated by scripts/gen-lhp-masters.mts — ${totalConflicts} conflict(s)`,
  "",
];
for (const c of conflicts) {
  conflictLines.push(
    `[${c.next.area}] ${c.next.kode} | size_norm=${JSON.stringify(c.next.sizeNorm)} | proses=${JSON.stringify(c.next.proses)}`,
  );
  conflictLines.push(
    `  - dropped: nama_mc=${JSON.stringify(c.previous.namaMc)} size=${JSON.stringify(c.previous.size)} st=${c.previous.st}`,
  );
  conflictLines.push(
    `  + kept:    nama_mc=${JSON.stringify(c.next.namaMc)} size=${JSON.stringify(c.next.size)} st=${c.next.st}`,
  );
}
writeFileSync(join(MASTERS, "duplicates.txt"), conflictLines.join("\n") + "\n", "utf8");

/* ─────────────────────────────── kode-lhp.data.ts ─────────────────────────────── */

/**
 * The seed is persisted as a JSON array literal rather than ~3000 inline object
 * literals: TypeScript cannot represent the inferred union of that many
 * distinct object shapes (TS2590 "union type that is too complex to
 * represent"). JSON.parse gives us a single typed array with no union blow-up,
 * while staying readable and diff-friendly.
 */
const jsonRows = allRows.map((row) => ({
  area: row.area,
  kode: row.kode,
  sizeNorm: row.sizeNorm,
  proses: row.proses,
  namaMc: row.namaMc,
  size: row.size,
  className: row.className,
  st: row.st,
}));

const dataLines = [
  "/**",
  " * AUTO-GENERATED by scripts/gen-lhp-masters.mts — do not edit by hand.",
  " *",
  " * Real plant master KODE per production area (RING_1/RING_2/RING_3/SE),",
  " * parsed from the vendor exports in lib/seed/data/lhp-masters/ and deduped by",
  " * (area, kode, size_norm, proses) last-wins. Seeded into cs_kode_lhp.",
  " *",
  " * Stored as a JSON literal (parsed once at module load) because a 3000-element",
  " * array of inline object literals trips TS2590 (union type too complex).",
  " *",
  " * Regenerate: npx tsx scripts/gen-lhp-masters.mts",
  " */",
  "import type { LhpArea } from \"../constants\";",
  "",
  "export interface KodeLhpSeedRow {",
  "  area: LhpArea;",
  "  kode: string;",
  "  sizeNorm: string;",
  "  proses: string;",
  "  namaMc: string;",
  "  size: string;",
  "  className: string | null;",
  "  st: number | null;",
  "}",
  "",
  "const SEED_JSON = String.raw`",
  JSON.stringify(jsonRows),
  "`;",
  "",
  "export const KODE_LHP_SEED: KodeLhpSeedRow[] = JSON.parse(SEED_JSON) as KodeLhpSeedRow[];",
  "",
  `export const KODE_LHP_SEED_COUNT = ${totalUnique};`,
  "",
];

writeFileSync(SEED_OUT, dataLines.join("\n"), "utf8");

/* ─────────────────────────────── mesin-alias.data.ts ─────────────────────────────── */

/**
 * The Job Desc master (`cs_mesin_alias`) is hand-curated plant data — see
 * `lib/seed/mesin-alias.source.ts`. We normalise it into the seed module so the
 * runtime never has to re-normalise, and so `jobdesc_norm` matches what
 * `normalizeJobdesc` produces for user input.
 *
 * We deliberately do NOT auto-generate an alias per machine name: the plant's own
 * job titles (BUBUT 01, GRINDING, POLISHING, LASER CUTTING, ...) are the real
 * vocabulary, and mirroring machine names would pollute the operator dropdown.
 */
const aliasRows = MESIN_ALIAS_SOURCE.map((a) => ({
  area: a.area,
  jobdescNorm: normalizeJobdesc(a.jobdesc),
  namaMc: a.namaMc,
  isConfirmed: a.isConfirmed,
}));

const aliasLines = [
  "/**",
  " * AUTO-GENERATED by scripts/gen-lhp-masters.mts — do not edit by hand.",
  " *",
  " * Machine alias rows (jobdesc -> machine group) for cs_mesin_alias.",
  " * Source: lib/seed/mesin-alias.source.ts (hand-curated plant data).",
  " * Rows with an empty namaMc are placeholders awaiting a machine decision;",
  " * the resolver ignores them, so those entries fall through to UNMATCHED.",
  " *",
  " * `jobdescNorm` is already normalised (uppercase, whitespace collapsed).",
  " *",
  " * Regenerate: npx tsx scripts/gen-lhp-masters.mts",
  " */",
  "import type { LhpArea } from \"../constants\";",
  "",
  "export interface MesinAliasSeedRow {",
  "  area: LhpArea;",
  "  jobdescNorm: string;",
  "  namaMc: string;",
  "  isConfirmed: boolean;",
  "}",
  "",
  "export const MESIN_ALIAS_SEED: MesinAliasSeedRow[] = [",
];
for (const a of aliasRows) {
  aliasLines.push(
    `  { area: ${JSON.stringify(a.area)}, jobdescNorm: ${JSON.stringify(a.jobdescNorm)}, namaMc: ${JSON.stringify(a.namaMc)}, isConfirmed: ${a.isConfirmed} },`,
  );
}
aliasLines.push("];", "");
writeFileSync(ALIAS_OUT, aliasLines.join("\n"), "utf8");

/* ─────────────────────────────── report ─────────────────────────────── */

for (const name of reportOrder) {
  const s = stats.find((x) => x.area === name)!;
  console.log(`${name} ${s.rows} -> ${s.unique} unique`);
}
console.log(`total ${totalRows} rows / ${totalUnique} unique / ${totalConflicts} conflicts`);
console.log(`wrote ${SEED_OUT}`);
console.log(`wrote ${join(MASTERS, "duplicates.txt")}`);
console.log(`mesin alias: ${aliasRows.length} rows (${aliasRows.filter((a) => a.isConfirmed).length} confirmed)`);
console.log(`wrote ${ALIAS_OUT}`);
