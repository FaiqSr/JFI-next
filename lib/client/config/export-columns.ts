"use client";

import type { ProductionModule, ProductionRecord } from "../types";

export interface ExportColumn {
  header: string;
  value: (row: ProductionRecord) => string | number;
}

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

function num(value: unknown): string | number {
  if (value === null || value === undefined || value === "") return "";
  const n = Number(value);
  return Number.isFinite(n) ? n : text(value);
}

function dateOf(row: ProductionRecord): string {
  const raw = (row.createdAt ?? row.created_at ?? row.tanggal) as string | undefined;
  if (!raw) return "";
  const value = String(raw);
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? match[1] : value;
}

const WAKTU: ExportColumn = { header: "WAKTU", value: (r) => dateOf(r) };
const NAMA_OPERATOR: ExportColumn = { header: "NAMA OPERATOR", value: (r) => text(r.namaOperator) };
const NO_SO: ExportColumn = { header: "NO SO", value: (r) => text(r.soNo) };
const JOB_DESCRIPTION: ExportColumn = { header: "JOB DESCRICTION", value: (r) => text(r.jobDescription) };
const NOTED_JD: ExportColumn = { header: "NOTED JD", value: (r) => text(r.notedJobdesc) };
const THICKNESS: ExportColumn = { header: "THICKNESS", value: (r) => text(r.thickness) };
const START: ExportColumn = { header: "START", value: (r) => text(r.timeStart) };
const STOP: ExportColumn = { header: "STOP", value: (r) => text(r.timeEnd) };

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
