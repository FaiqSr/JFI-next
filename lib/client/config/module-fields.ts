"use client";

import type { LhpArea, ProductionModule } from "@/lib/client/types";
import type { Option } from "@/lib/client/config/options";
import {
  DJG_FILLER_OPTIONS,
  DJG_JOB_DESC_OPTIONS,
  DJG_METAL_OPTIONS,
  DJG_PRODUCT_TYPE_OPTIONS,
  DJG_THICKNESS_OPTIONS,
  GNM_JOB_DESC_OPTIONS,
  GNM_THICKNESS_OPTIONS,
  GNM_TYPE1_OPTIONS,
  GNM_TYPE2_OPTIONS,
  RING_MATERIAL_TYPE_OPTIONS,
  RING_PRODUCT_OPTIONS,
  RING_THICKNESS_OPTIONS,
  SE_FILLER_OPTIONS,
  SE_HOOP_OPTIONS,
  SE_INNER_RING_OPTIONS,
  SE_OUTER_RING_OPTIONS,
  SE_THICKNESS_OPTIONS,
  SHIFT_SELECT_OPTIONS,
} from "@/lib/client/config/module-options";

/** Field metadata per module for the detail/edit modals (dashboard area). */

export type FieldKind = "text" | "number" | "time" | "note" | "select";

export interface ModuleField {
  key: string;
  label: string;
  kind: FieldKind;
  section: "identity" | "material" | "time" | "downtime" | "result" | "note";
  readOnly?: boolean;
  /** Dropdown choices for `kind: "select"`. */
  options?: Option[];
  /** Must not be blank before the record can be saved. */
  required?: boolean;
  /** Prepend a blank choice; a blank value is submitted as `null`. */
  nullable?: boolean;
  /** Unit suffix shown inside a numeric input (e.g. `menit`, `pcs`). */
  unit?: string;
  /** Grid span hint for the edit form (defaults to a single column). */
  span?: 1 | 2;
}

const STOP_FIELDS: ModuleField[] = [
  { key: "gantiOrderA", label: "A — Ganti Order", kind: "number", section: "downtime", nullable: true, unit: "menit" },
  { key: "repairB", label: "B — Repair", kind: "number", section: "downtime", nullable: true, unit: "menit" },
  { key: "materialTungguC", label: "C — Material Tunggu", kind: "number", section: "downtime", nullable: true, unit: "menit" },
  { key: "operatorD", label: "D — Operator", kind: "number", section: "downtime", nullable: true, unit: "menit" },
  { key: "maintenanceE", label: "E — Maintenance", kind: "number", section: "downtime", nullable: true, unit: "menit" },
  { key: "checkingF", label: "F — Checking", kind: "number", section: "downtime", nullable: true, unit: "menit" },
];

const RING_FIELDS: ModuleField[] = [
  { key: "namaOperator", label: "Operator", kind: "text", section: "identity", readOnly: true },
  { key: "soNo", label: "SO Number", kind: "text", section: "identity", required: true },
  { key: "jobDescription", label: "Job Description", kind: "select", section: "identity", required: true, options: [] },
  { key: "notedJobdesc", label: "Noted Jobdesc", kind: "note", section: "identity", nullable: true, span: 2 },
  { key: "productName", label: "Product", kind: "select", section: "material", required: true, options: RING_PRODUCT_OPTIONS },
  { key: "materialType", label: "Material Type", kind: "select", section: "material", required: true, options: RING_MATERIAL_TYPE_OPTIONS },
  { key: "size", label: "Size", kind: "text", section: "material", required: true },
  { key: "class", label: "Class", kind: "text", section: "material", required: true },
  { key: "thickness", label: "Thickness", kind: "select", section: "material", nullable: true, options: RING_THICKNESS_OPTIONS },
  { key: "notedSizeOdId", label: "Noted Size/OD/ID", kind: "note", section: "material", nullable: true, span: 2 },
  { key: "materialNoted", label: "Material Noted", kind: "note", section: "material", nullable: true, span: 2 },
  { key: "timeStart", label: "Mulai", kind: "time", section: "time", required: true },
  { key: "timeEnd", label: "Selesai", kind: "time", section: "time", required: true },
  { key: "shift", label: "Shift", kind: "select", section: "time", required: true, options: SHIFT_SELECT_OPTIONS },
  { key: "timeNote", label: "Keterangan Waktu", kind: "note", section: "time", nullable: true, span: 2 },
  ...STOP_FIELDS,
  { key: "finishGoodFG", label: "Finish Good (FG)", kind: "number", section: "result", nullable: true, unit: "pcs" },
  { key: "reject", label: "Reject", kind: "number", section: "result", nullable: true, unit: "pcs" },
];

const SE_FIELDS: ModuleField[] = [
  { key: "namaOperator", label: "Operator", kind: "text", section: "identity", readOnly: true },
  { key: "soNo", label: "SO Number", kind: "text", section: "identity", required: true },
  { key: "jobDescription", label: "Job Description", kind: "select", section: "identity", required: true, options: [] },
  { key: "notedJobdesc", label: "Noted Jobdesc", kind: "note", section: "identity", nullable: true, span: 2 },
  { key: "size", label: "Size", kind: "text", section: "material", required: true },
  { key: "class", label: "Class", kind: "text", section: "material", required: true },
  { key: "hoop", label: "HOOP", kind: "select", section: "material", nullable: true, options: SE_HOOP_OPTIONS },
  { key: "filler", label: "FILLER", kind: "select", section: "material", nullable: true, options: SE_FILLER_OPTIONS },
  { key: "innerRing", label: "Inner Ring", kind: "select", section: "material", nullable: true, options: SE_INNER_RING_OPTIONS },
  { key: "outerRing", label: "Outer Ring", kind: "select", section: "material", nullable: true, options: SE_OUTER_RING_OPTIONS },
  { key: "thickness", label: "Thickness", kind: "select", section: "material", nullable: true, options: SE_THICKNESS_OPTIONS },
  { key: "notedMaterial", label: "Material Noted", kind: "note", section: "material", nullable: true, span: 2 },
  { key: "notedSizeOdId", label: "Noted Size/OD/ID", kind: "note", section: "material", nullable: true, span: 2 },
  { key: "timeStart", label: "Mulai", kind: "time", section: "time", required: true },
  { key: "timeEnd", label: "Selesai", kind: "time", section: "time", required: true },
  { key: "shift", label: "Shift", kind: "select", section: "time", required: true, options: SHIFT_SELECT_OPTIONS },
  { key: "timeNote", label: "Keterangan Waktu", kind: "note", section: "time", nullable: true, span: 2 },
  ...STOP_FIELDS,
  { key: "finishGoodFG", label: "Finish Good (FG)", kind: "number", section: "result", nullable: true, unit: "pcs" },
  { key: "reject", label: "Reject", kind: "number", section: "result", nullable: true, unit: "pcs" },
];

const DJG_FIELDS: ModuleField[] = [
  { key: "namaOperator", label: "Operator", kind: "text", section: "identity", readOnly: true },
  { key: "soNo", label: "SO Number", kind: "text", section: "identity", required: true },
  { key: "productName", label: "Product Name", kind: "text", section: "identity", required: true },
  { key: "jobDescription", label: "Job Description", kind: "select", section: "identity", required: true, options: DJG_JOB_DESC_OPTIONS },
  { key: "notedJobdesc", label: "Noted Jobdesc", kind: "note", section: "identity", nullable: true, span: 2 },
  { key: "typeProduct", label: "Type Product", kind: "select", section: "material", required: true, options: DJG_PRODUCT_TYPE_OPTIONS },
  { key: "innerDiameter", label: "Inner Diameter (ID)", kind: "text", section: "material" },
  { key: "outerDiameter", label: "Outer Diameter (OD)", kind: "text", section: "material" },
  { key: "thickness", label: "Thickness", kind: "select", section: "material", nullable: true, options: DJG_THICKNESS_OPTIONS },
  { key: "metal", label: "METAL", kind: "select", section: "material", nullable: true, options: DJG_METAL_OPTIONS },
  { key: "filler", label: "FILLER", kind: "select", section: "material", nullable: true, options: DJG_FILLER_OPTIONS },
  { key: "notedSizeOdId", label: "Noted Size/OD/ID", kind: "note", section: "material", nullable: true, span: 2 },
  { key: "materialNoted", label: "Material Noted", kind: "note", section: "material", nullable: true, span: 2 },
  { key: "timeStart", label: "Mulai", kind: "time", section: "time", required: true },
  { key: "timeEnd", label: "Selesai", kind: "time", section: "time", required: true },
  { key: "timeNote", label: "Keterangan Waktu", kind: "note", section: "time", nullable: true, span: 2 },
  { key: "fg", label: "Finish Good (FG)", kind: "number", section: "result", nullable: true, unit: "pcs" },
  { key: "rework", label: "Rework", kind: "number", section: "result", nullable: true, unit: "pcs" },
];

const GNM_FIELDS: ModuleField[] = [
  { key: "namaOperator", label: "Operator", kind: "text", section: "identity", readOnly: true },
  { key: "soNo", label: "SO Number", kind: "text", section: "identity", required: true },
  { key: "jobDescription", label: "Job Description", kind: "select", section: "identity", required: true, options: GNM_JOB_DESC_OPTIONS },
  { key: "notedJobdesc", label: "Noted Jobdesc", kind: "note", section: "identity", nullable: true, span: 2 },
  { key: "size", label: "Size", kind: "text", section: "material", required: true },
  { key: "class", label: "Class", kind: "text", section: "material", required: true },
  { key: "type1", label: "Type 1", kind: "select", section: "material", nullable: true, options: GNM_TYPE1_OPTIONS },
  { key: "type2", label: "Type 2", kind: "select", section: "material", nullable: true, options: GNM_TYPE2_OPTIONS },
  { key: "thickness", label: "Thickness", kind: "select", section: "material", nullable: true, options: GNM_THICKNESS_OPTIONS },
  { key: "notedSizeOdId", label: "Noted Size/OD/ID", kind: "note", section: "material", nullable: true, span: 2 },
  { key: "materialNoted", label: "Material Noted", kind: "note", section: "material", nullable: true, span: 2 },
  { key: "timeStart", label: "Mulai", kind: "time", section: "time", required: true },
  { key: "timeEnd", label: "Selesai", kind: "time", section: "time", required: true },
  { key: "shift", label: "Shift", kind: "select", section: "time", required: true, options: SHIFT_SELECT_OPTIONS },
  { key: "timeNote", label: "Keterangan Waktu", kind: "note", section: "time", nullable: true, span: 2 },
  ...STOP_FIELDS,
  { key: "finishGoodFG", label: "Finish Good (FG)", kind: "number", section: "result", nullable: true, unit: "pcs" },
  { key: "reject", label: "Reject", kind: "number", section: "result", nullable: true, unit: "pcs" },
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

/** Section hint shown in the edit modal header strip. */
export const SECTION_HINTS: Record<ModuleField["section"], string> = {
  identity: "Nomor SO, job description, dan deskripsi pekerjaan.",
  material: "Tipe material, produk, ukuran, dan ketebalan.",
  time: "Jam mulai, jam selesai, dan shift operator.",
  downtime: "Kode A–F dalam menit. Total dihitung otomatis.",
  result: "Kuantitas barang jadi dan reject.",
  note: "Keterangan pendukung untuk lembar kerja ini.",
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
 * Returns a copy of the module's fields with the Job Description options
 * replaced by the live LHP master list for its area. Modules without a master
 * area (DJG/GNM) pass through unchanged. `Tidak Ada Pilihan` is kept first
 * because the modal's note rule depends on it.
 */
export function moduleFieldsWithJobDesc(
  module: ProductionModule,
  jobDescByArea: Partial<Record<LhpArea, string[]>>,
): ModuleField[] {
  const base = MODULE_FIELDS[module];
  const area = MODULE_AREA[module];
  const dynamic = area ? jobDescByArea[area] : undefined;
  if (!dynamic || dynamic.length === 0) return base;
  const options: Option[] = [
    { label: "Tidak Ada Pilihan", value: "Tidak Ada Pilihan" },
    ...dynamic.map((v) => ({ label: v, value: v })),
  ];
  return base.map((field) =>
    field.key === "jobDescription" ? { ...field, options } : field,
  );
}

/**
 * The LHP master area that owns a module's job-description list.
 * DJG and GNM have no master area, so the job description uses the static list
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
