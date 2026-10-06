"use client";

import type { LhpArea, ProductionModule } from "@/lib/client/types";

/** Field metadata per module for the detail/edit modals (dashboard area). */

export type FieldKind = "text" | "number" | "time" | "note" | "select";

export interface ModuleField {
  key: string;
  label: string;
  kind: FieldKind;
  section: "identity" | "material" | "time" | "downtime" | "result" | "note";
  readOnly?: boolean;
  options?: string[];
  /** Grid span hint for the edit form (defaults to a single column). */
  span?: 1 | 2;
}

const STOP_FIELDS: ModuleField[] = [
  { key: "gantiOrderA", label: "A — Ganti Order", kind: "number", section: "downtime" },
  { key: "repairB", label: "B — Repair", kind: "number", section: "downtime" },
  { key: "materialTungguC", label: "C — Material Tunggu", kind: "number", section: "downtime" },
  { key: "operatorD", label: "D — Operator", kind: "number", section: "downtime" },
  { key: "maintenanceE", label: "E — Maintenance", kind: "number", section: "downtime" },
  { key: "checkingF", label: "F — Checking", kind: "number", section: "downtime" },
];

const RING_FIELDS: ModuleField[] = [
  { key: "namaOperator", label: "Operator", kind: "text", section: "identity", readOnly: true },
  { key: "soNo", label: "SO Number", kind: "text", section: "identity" },
  { key: "jobDescription", label: "Job Description", kind: "select", section: "identity" },
  { key: "notedJobdesc", label: "Noted Jobdesc", kind: "note", section: "identity", span: 2 },
  { key: "productName", label: "Product", kind: "text", section: "material" },
  { key: "materialType", label: "Material Type", kind: "text", section: "material" },
  { key: "size", label: "Size", kind: "text", section: "material" },
  { key: "class", label: "Class", kind: "text", section: "material" },
  { key: "thickness", label: "Thickness", kind: "text", section: "material" },
  { key: "notedSizeOdId", label: "Noted Size/OD/ID", kind: "note", section: "material", span: 2 },
  { key: "materialNoted", label: "Material Noted", kind: "note", section: "material", span: 2 },
  { key: "timeStart", label: "Mulai", kind: "time", section: "time" },
  { key: "timeEnd", label: "Selesai", kind: "time", section: "time" },
  { key: "shift", label: "Shift", kind: "number", section: "time" },
  { key: "timeNote", label: "Keterangan Waktu", kind: "note", section: "time", span: 2 },
  ...STOP_FIELDS,
  { key: "finishGoodFG", label: "Finish Good (FG)", kind: "number", section: "result" },
  { key: "reject", label: "Reject", kind: "number", section: "result" },
];

const SE_FIELDS: ModuleField[] = [
  { key: "namaOperator", label: "Operator", kind: "text", section: "identity", readOnly: true },
  { key: "soNo", label: "SO Number", kind: "text", section: "identity" },
  { key: "jobDescription", label: "Job Description", kind: "select", section: "identity" },
  { key: "notedJobdesc", label: "Noted Jobdesc", kind: "note", section: "identity", span: 2 },
  { key: "size", label: "Size", kind: "text", section: "material" },
  { key: "class", label: "Class", kind: "text", section: "material" },
  { key: "hoop", label: "HOOP", kind: "text", section: "material" },
  { key: "filler", label: "FILLER", kind: "text", section: "material" },
  { key: "innerRing", label: "Inner Ring", kind: "text", section: "material" },
  { key: "outerRing", label: "Outer Ring", kind: "text", section: "material" },
  { key: "thickness", label: "Thickness", kind: "text", section: "material" },
  { key: "notedMaterial", label: "Material Noted", kind: "note", section: "material", span: 2 },
  { key: "notedSizeOdId", label: "Noted Size/OD/ID", kind: "note", section: "material", span: 2 },
  { key: "timeStart", label: "Mulai", kind: "time", section: "time" },
  { key: "timeEnd", label: "Selesai", kind: "time", section: "time" },
  { key: "shift", label: "Shift", kind: "number", section: "time" },
  { key: "timeNote", label: "Keterangan Waktu", kind: "note", section: "time", span: 2 },
  ...STOP_FIELDS,
  { key: "finishGoodFG", label: "Finish Good (FG)", kind: "number", section: "result" },
  { key: "reject", label: "Reject", kind: "number", section: "result" },
];

const DJG_FIELDS: ModuleField[] = [
  { key: "namaOperator", label: "Operator", kind: "text", section: "identity", readOnly: true },
  { key: "soNo", label: "SO Number", kind: "text", section: "identity" },
  { key: "productName", label: "Product Name", kind: "text", section: "identity" },
  { key: "jobDescription", label: "Job Description", kind: "select", section: "identity" },
  { key: "notedJobdesc", label: "Noted Jobdesc", kind: "note", section: "identity", span: 2 },
  { key: "typeProduct", label: "Type Product", kind: "text", section: "material" },
  { key: "innerDiameter", label: "Inner Diameter", kind: "text", section: "material" },
  { key: "outerDiameter", label: "Outer Diameter", kind: "text", section: "material" },
  { key: "thickness", label: "Thickness", kind: "text", section: "material" },
  { key: "metal", label: "METAL", kind: "text", section: "material" },
  { key: "filler", label: "FILLER", kind: "text", section: "material" },
  { key: "notedSizeOdId", label: "Noted Size/OD/ID", kind: "note", section: "material", span: 2 },
  { key: "materialNoted", label: "Material Noted", kind: "note", section: "material", span: 2 },
  { key: "timeStart", label: "Mulai", kind: "time", section: "time" },
  { key: "timeEnd", label: "Selesai", kind: "time", section: "time" },
  { key: "timeNote", label: "Keterangan Waktu", kind: "note", section: "time", span: 2 },
  { key: "fg", label: "Finish Good (FG)", kind: "number", section: "result" },
  { key: "rework", label: "Rework", kind: "number", section: "result" },
];

const GNM_FIELDS: ModuleField[] = [
  { key: "namaOperator", label: "Operator", kind: "text", section: "identity", readOnly: true },
  { key: "soNo", label: "SO Number", kind: "text", section: "identity" },
  { key: "jobDescription", label: "Job Description", kind: "select", section: "identity" },
  { key: "notedJobdesc", label: "Noted Jobdesc", kind: "note", section: "identity", span: 2 },
  { key: "size", label: "Size", kind: "text", section: "material" },
  { key: "class", label: "Class", kind: "text", section: "material" },
  { key: "type1", label: "Type 1", kind: "text", section: "material" },
  { key: "type2", label: "Type 2", kind: "text", section: "material" },
  { key: "thickness", label: "Thickness", kind: "text", section: "material" },
  { key: "notedSizeOdId", label: "Noted Size/OD/ID", kind: "note", section: "material", span: 2 },
  { key: "materialNoted", label: "Material Noted", kind: "note", section: "material", span: 2 },
  { key: "timeStart", label: "Mulai", kind: "time", section: "time" },
  { key: "timeEnd", label: "Selesai", kind: "time", section: "time" },
  { key: "shift", label: "Shift", kind: "number", section: "time" },
  { key: "timeNote", label: "Keterangan Waktu", kind: "note", section: "time", span: 2 },
  ...STOP_FIELDS,
  { key: "finishGoodFG", label: "Finish Good (FG)", kind: "number", section: "result" },
  { key: "reject", label: "Reject", kind: "number", section: "result" },
];

export const MODULE_FIELDS: Record<ProductionModule, ModuleField[]> = {
  "ring-satu": RING_FIELDS,
  "ring-dua": RING_FIELDS,
  "ring-tiga": RING_FIELDS,
  se: SE_FIELDS,
  djg: DJG_FIELDS,
  gnm: GNM_FIELDS,
};

export const SECTION_LABELS: Record<ModuleField["section"], string> = {
  identity: "Identitas & SO",
  material: "Spesifikasi Produk & Material",
  time: "Waktu",
  downtime: "Breakdown Non-Produktif",
  result: "Hasil",
  note: "Catatan",
};

/** Server-owned/derived keys never sent in an update payload. */
const DROPPED_KEYS = new Set(["id", "createdAt", "operatorId", "namaOperator"]);

/** Builds an update payload from edited fields (identity fields are never sent). */
export function toPayload(
  module: ProductionModule,
  edits: Record<string, unknown>,
): Record<string, unknown> {
  const allowed = new Set(MODULE_FIELDS[module].filter((f) => !f.readOnly).map((f) => f.key));
  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(edits)) {
    if (DROPPED_KEYS.has(key)) continue;
    if (!allowed.has(key)) continue;
    payload[key] = value;
  }
  return payload;
}

/** Keeps only the fields rendered for a module (detail view). */
export function moduleFields(module: ProductionModule): ModuleField[] {
  return MODULE_FIELDS[module];
}

/**
 * The LHP master area that owns a module's job-description list.
 * DJG and GNM have no master area, so the job description is a free-text list
 * from the shared fallback (same values the entry pages offer).
 */
export const MODULE_AREA: Record<ProductionModule, LhpArea | null> = {
  "ring-satu": "RING_1",
  "ring-dua": "RING_2",
  "ring-tiga": "RING_3",
  se: "SE",
  djg: null,
  gnm: null,
};
