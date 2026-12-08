"use client";

import type { ProductionModule, ProductionRecord } from "../types";

/**
 * Fixed Excel export layout per production area.
 *
 * The dashboard's "Export Excel" button asks the server for every row in the
 * active filter and writes a `.xlsx` whose header is a fixed factory sheet — not
 * the on-screen columns. Each column declares the exact header text the plant
 * expects plus a value extractor over the wire row.
 *
 * Only columns that exist in that area's DB table are listed; a field the area
 * does not have (e.g. SIZE/CLASS on DJG) is simply absent, never blank.
 */

export interface ExportColumn {
  header: string;
  value: (row: ProductionRecord) => string | number;
}

/** Trimmed text cell — `null`/`undefined`/blank renders as an empty string. */
function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

/** Numeric cell — blank for `null`/`undefined`/non-finite, else the number. */
function num(value: unknown): string | number {
  if (value === null || value === undefined || value === "") return "";
  const n = Number(value);
  return Number.isFinite(n) ? n : text(value);
}

/**
 * ISO timestamp -> `YYYY-MM-DD`. Mirrors `dateOf()` in ProductionModuleView:
 * production rows carry `createdAt`, and WAKTU is the production date.
 */
function dateOf(row: ProductionRecord): string {
  const raw = (row.createdAt ?? row.created_at ?? row.tanggal) as string | undefined;
  if (!raw) return "";
  const value = String(raw);
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? match[1] : value;
}

/* Identity + time columns shared by every area. */
const WAKTU: ExportColumn = { header: "WAKTU", value: (r) => dateOf(r) };
const NAMA_OPERATOR: ExportColumn = { header: "NAMA OPERATOR", value: (r) => text(r.namaOperator) };
const NO_SO: ExportColumn = { header: "NO SO", value: (r) => text(r.soNo) };
const JOB_DESCRIPTION: ExportColumn = { header: "JOB DESCRICTION", value: (r) => text(r.jobDescription) };
const NOTED_JD: ExportColumn = { header: "NOTED JD", value: (r) => text(r.notedJobdesc) };
const THICKNESS: ExportColumn = { header: "THICKNESS", value: (r) => text(r.thickness) };
const START: ExportColumn = { header: "START", value: (r) => text(r.timeStart) };
const STOP: ExportColumn = { header: "STOP", value: (r) => text(r.timeEnd) };

/** Non-productive A–F minutes, shared by Ring/SE/GNM. */
const STOP_COLUMNS: ExportColumn[] = [
  { header: "A - GANTI ORDER", value: (r) => num(r.gantiOrderA) },
  { header: "B - REPAIR", value: (r) => num(r.repairB) },
  { header: "C - MATERIAL TUNGGU", value: (r) => num(r.materialTungguC) },
  { header: "D - OPERATOR", value: (r) => num(r.operatorD) },
  { header: "E - MAINTENANCE", value: (r) => num(r.maintenanceE) },
  { header: "F - CHECKING", value: (r) => num(r.checkingF) },
];

const REJECT: ExportColumn = { header: "G - REJECT", value: (r) => num(r.reject) };
const FINISH_GOOD: ExportColumn = { header: "FG - FINISH GOOD", value: (r) => num(r.finishGoodFG) };

/** Ring 1/2/3 share one column layout. */
const RING_COLUMNS: ExportColumn[] = [
  WAKTU,
  NAMA_OPERATOR,
  NO_SO,
  JOB_DESCRIPTION,
  NOTED_JD,
  { header: "SIZE", value: (r) => text(r.size) },
  { header: "CLASS", value: (r) => text(r.class) },
  THICKNESS,
  { header: "NOTED MATERIAL", value: (r) => text(r.materialNoted) },
  START,
  STOP,
  ...STOP_COLUMNS,
  REJECT,
  FINISH_GOOD,
];

/** SE: HOOP/FILLER/IR/OR replace the ring's material-type/size pair. */
const SE_COLUMNS: ExportColumn[] = [
  WAKTU,
  NAMA_OPERATOR,
  NO_SO,
  JOB_DESCRIPTION,
  NOTED_JD,
  { header: "SIZE", value: (r) => text(r.size) },
  { header: "CLASS", value: (r) => text(r.class) },
  { header: "MATERIAL HOOP", value: (r) => text(r.hoop) },
  { header: "MATERIAL FILLER", value: (r) => text(r.filler) },
  { header: "MATERIAL IR", value: (r) => text(r.innerRing) },
  { header: "MATERIAL OR", value: (r) => text(r.outerRing) },
  THICKNESS,
  { header: "NOTED MATERIAL", value: (r) => text(r.notedMaterial) },
  START,
  STOP,
  ...STOP_COLUMNS,
  REJECT,
  FINISH_GOOD,
];

/**
 * DJG has no size/class/A–F. Its IR/OR come from inner/outer diameter and its
 * result columns are REWORK + FG (never Reject).
 */
const DJG_COLUMNS: ExportColumn[] = [
  WAKTU,
  NAMA_OPERATOR,
  NO_SO,
  JOB_DESCRIPTION,
  NOTED_JD,
  { header: "MATERIAL FILLER", value: (r) => text(r.filler) },
  { header: "MATERIAL IR", value: (r) => text(r.innerDiameter) },
  { header: "MATERIAL OR", value: (r) => text(r.outerDiameter) },
  THICKNESS,
  { header: "NOTED MATERIAL", value: (r) => text(r.materialNoted) },
  START,
  STOP,
  { header: "H - REWORK", value: (r) => num(r.rework) },
  { header: "FG - FINISH GOOD", value: (r) => num(r.fg) },
];

/** GNM mirrors the ring layout (size/class/type + A–F + reject + FG). */
const GNM_COLUMNS: ExportColumn[] = [
  WAKTU,
  NAMA_OPERATOR,
  NO_SO,
  JOB_DESCRIPTION,
  NOTED_JD,
  { header: "SIZE", value: (r) => text(r.size) },
  { header: "CLASS", value: (r) => text(r.class) },
  THICKNESS,
  { header: "NOTED MATERIAL", value: (r) => text(r.materialNoted) },
  START,
  STOP,
  ...STOP_COLUMNS,
  REJECT,
  FINISH_GOOD,
];

export const EXPORT_COLUMNS: Record<ProductionModule, ExportColumn[]> = {
  "ring-satu": RING_COLUMNS,
  "ring-dua": RING_COLUMNS,
  "ring-tiga": RING_COLUMNS,
  se: SE_COLUMNS,
  djg: DJG_COLUMNS,
  gnm: GNM_COLUMNS,
};

/** Builds the sheet rows (one object per record) for a module. */
export function buildExportRows(
  module: ProductionModule,
  records: ProductionRecord[],
): Record<string, string | number>[] {
  const columns = EXPORT_COLUMNS[module];
  return records.map((row) => {
    const out: Record<string, string | number> = {};
    for (const col of columns) out[col.header] = col.value(row);
    return out;
  });
}
