"use client";

import { NONE_OPTION } from "@/lib/constants";

/**
 * Dropdown option catalogues — ported from entry `constants/options.ts`.
 * `NONE_OPTION` is always the FIRST option of each select and forces a note field.
 */

export interface Option {
  label: string;
  value: string;
}

export const NONE: Option = { label: NONE_OPTION, value: NONE_OPTION };

function withNone(values: string[]): Option[] {
  return [NONE, ...values.map((v) => ({ label: v, value: v }))];
}

/** Builds Job Description options: dynamic list first, NONE_OPTION always first. */
export function buildJobDescOptions(list: string[] | null, fallback: string[]): Option[] {
  if (list && list.length > 0) return withNone(list);
  return withNone(fallback);
}

/**
 * Shift choices — nilai numerik ('1'|'2') supaya payload Ring/SE bisa
 * Number(state.shift); label tetap "Shift 1..2". TIDAK memakai withNone() —
 * shift adalah field wajib tanpa opsi "Tidak Ada Pilihan".
 * Hanya dua shift tersedia untuk input baru; Shift 3 legacy tetap dipertahankan
 * di histori/backend fallback, tidak dipilih dari UI.
 */
export const SHIFT_OPTIONS: Option[] = [
  { label: "Shift 1", value: "1" },
  { label: "Shift 2", value: "2" },
];

/* ─────────────────────────────── Ring ─────────────────────────────── */

// Disamakan dengan mobile app (FormProductRing1/2) supaya payload web/mobile identik.
export const MATERIAL_TYPE = withNone([
  "Tanpa IR/OR",
  "CS",
  "SS 304/304L",
  "SS 316/316L",
  "SPCC",
  "SS 321",
  "SS 347",
  "SS 317L",
  "DUPLEX 2205",
  "MONEL",
  "TITANIUM",
  "INCOLOY",
  "HASTELOY",
  "ALUMINIUM",
  "BRASS",
  "COOPER",
]);

export const PRODUCT_RING = withNone(["IR", "OR", "SOLID", "NON STANDARD"]);

// Disamakan dengan mobile app (FormProductRing1/2 thicknessOptions).
export const THICKNESS_RING = withNone(["0", "1 mm", "1.5 mm", "2 mm", "3 mm", "4 mm", "5 mm"]);

/* ─────────────────────────────── SE ─────────────────────────────── */

export const SE_MATERIAL_HOOP = withNone([
  "SS 304/304L",
  "SS 316/316L",
  "SS 321",
  "SS 347",
  "SS 317L",
  "DUPLEX 2205",
  "MONEL",
  "TITANIUM",
  "INCOLOY",
  "HASTELOY",
  "SS 410",
]);

// Disamakan dengan mobile app (FormSealingElement fillerOptions):
// tanpa "GRAPHITE SGL", memakai "Ceramic".
export const SE_MATERIAL_FILLER = withNone([
  "GRAPHITE",
  "PTFE",
  "NON ASBESTOS",
  "Ceramic",
  "MICA",
  "VERMICULITE",
  "ASBESTOS",
]);

// Disamakan dengan mobile app (FormSealingElement thicknessOptions).
export const SE_THICKNESS = withNone(["3.5 mm", "4.5 mm", "6.4 mm"]);

/* ─────────────────────────────── DJG ─────────────────────────────── */

export const DJG_THICKNESS = withNone(["0", "1 mm", "1,5 mm", "2 mm", "3 mm", "4 mm", "5 mm"]);

export const DJG_MATERIAL_FILLER = withNone([
  "GRAPHITE",
  "GRAPHITE SGL",
  "PTFE",
  "NON ASBESTOS",
  "CERAMIC",
  "MICA",
  "VERMICULITE",
  "ASBESTOS",
  "METAL",
]);

export const DJG_MATERIAL_METAL = withNone([
  "CS",
  "SS 304/304L",
  "SS 316/316L",
  "SPCC",
  "SS 321",
  "SS 347",
  "SS 317L",
  "DUPLEX 2205",
  "MONEL",
  "TITANIUM",
  "INCOLOY",
  "HASTELOY",
  "ALUMINIUM",
  "BRASS",
  "COPPER",
]);

export const DJG_PRODUCT_TYPE = withNone([
  "A",
  "B",
  "B1",
  "C",
  "D",
  "E",
  "E1",
  "F",
  "F1",
  "G",
  "H",
  "J",
  "J1",
  "K",
  "L",
  "M",
  "N",
  "N1",
  "P",
  "S",
  "T",
  "U",
  "Y",
  "Z",
  "Z1",
]);

/* ─────────────────────────────── GNM ─────────────────────────────── */

export const GNM_TYPE_1 = withNone(["RF", "FF"]);

export const GNM_TYPE_2 = withNone([
  "A",
  "B",
  "B1",
  "C",
  "D",
  "E",
  "E1",
  "F",
  "F1",
  "G",
  "H",
  "J",
  "J1",
  "K",
  "L",
  "M",
  "N",
  "N1",
  "P",
  "S",
  "T",
  "U",
  "Y",
  "Z",
  "Z1",
]);

export const GNM_THICKNESS = withNone([
  "0.5 mm",
  "1 mm",
  "1.5 mm",
  "2 mm",
  "3 mm",
  "4 mm",
  "5 mm",
  "6 mm",
  "7 mm",
  "8 mm",
]);

/* ─────────────────────── Job Description (reference `opts()`) ───────────────────────
 * The reference keeps Job Description as the SAME `Option[]` as every other
 * select (NONE_OPTION first) — both for the API-driven list and the static
 * fallback. These constants mirror that exactly.
 */

export const RING1_JOB_DESC = withNone(["LASER CUTTING", "P. PRESS 1", "P. PRESS 2", "P. PRESS 3", "DEBURING"]);

export const RING2_JOB_DESC = withNone([
  "Las Pahat - Asah Pahat",
  "BUBUT 1",
  "BUBUT 2",
  "BUBUT 3",
  "BUBUT 4",
  "BUBUT 5",
  "BUBUT 6",
  "BUBUT 7",
  "BUBUT 8",
  "BUBUT 9",
  "BUBUT 10",
  "BUBUT 11",
  "CNC",
  "TURET 1",
  "TURET 2",
  "TURET 3",
  "TURET 4",
  "TURET 5",
]);

export const RING3_JOB_DESC = withNone([
  "LASER CUTTING",
  "CUT STRIP",
  "STRAIGHTENING",
  "BENDING (automatic)",
  "BENDING (manual)",
  "FLATTENING",
  "CUT RING",
  "WELDING",
  "GRINDING",
  "GRINDING (welding)",
  "GRINDING (solid)",
  "ANGLING IR",
  "GROVE OR",
  "POLESHING",
  "BUBUT",
  "PAINTING",
  "POWDER COATING",
]);

export const SE_JOB_DESC = withNone([
  "MARKING",
  "WINDING 01",
  "WINDING 03",
  "WINDING 05",
  "WINDING 06",
  "WINDING 07",
  "WINDING 09",
  "WINDING 10",
  "WINDING 11",
  "WINDING 13",
  "SHAPING",
  "ASSY MANUAL",
  "ASSY MACHINE",
  "CUT HOOP",
  "CLEANING",
  "ROLLING",
  "PACKAGING",
]);

export const DJG_JOB_DESC = withNone([
  "DRAWING",
  "CUTTING",
  "CUTTING RIB",
  "MOULDING",
  "RADIUS",
  "INSERT FILLER",
  "LIPAT/TUTUP",
  "ROLL",
  "FIBRO",
  "CORRUGATED",
  "BRUSHING",
  "REPAIR",
  "CLEANING",
  "PACKAGING",
  "LUBRICATED OIL",
  "CUT FILLER",
  "WELDING",
  "BRIEFING",
]);

export const GNM_JOB_DESC = withNone([
  "Drawing",
  "Cutting",
  "Finishing",
  "Cleaning",
  "Repair",
  "Packing",
]);

/* ─────────────────────── aliases (legacy names) ───────────────────────
 * The dashboard edit modal and `lib/client/module-options.ts` were written
 * against these names. They alias the reference catalogues so the two
 * surfaces can never drift apart again.
 */

export const PRODUCT_NAMES: Option[] = PRODUCT_RING;
export const MATERIAL_TYPES: Option[] = MATERIAL_TYPE;
export const THICKNESS_OPTIONS: Option[] = THICKNESS_RING;

export const HOOP_OPTIONS: Option[] = SE_MATERIAL_HOOP;
export const FILLER_OPTIONS: Option[] = SE_MATERIAL_FILLER;
export const INNER_RING_OPTIONS: Option[] = MATERIAL_TYPE;
export const OUTER_RING_OPTIONS: Option[] = MATERIAL_TYPE;

export const DJG_TYPE_PRODUCT: Option[] = DJG_PRODUCT_TYPE;
export const DJG_METAL: Option[] = DJG_MATERIAL_METAL;
export const DJG_FILLER: Option[] = DJG_MATERIAL_FILLER;

export const GNM_TYPE1: Option[] = GNM_TYPE_1;
export const GNM_TYPE2: Option[] = GNM_TYPE_2;

/* ─────────────────────── static Job Description fallbacks per area ───────────────────────
 * Used only when the live master (`cs_mesin_alias` →
 * `/api/cs/produksi/lhp/master/jobdesc-options`) returns nothing, so the
 * dropdown always has something to offer. Values mirror the reference
 * `RING1/2/3_JOB_DESC` / `SE_JOB_DESC` constants.
 */

export const RING_JOB_DESC_FALLBACK: string[] = RING1_JOB_DESC.slice(1).map((o) => o.value);
export const RING2_JOB_DESC_FALLBACK: string[] = RING2_JOB_DESC.slice(1).map((o) => o.value);
export const RING3_JOB_DESC_FALLBACK: string[] = RING3_JOB_DESC.slice(1).map((o) => o.value);
export const SE_JOB_DESC_FALLBACK: string[] = SE_JOB_DESC.slice(1).map((o) => o.value);
export const DJG_JOB_DESC_FALLBACK: string[] = DJG_JOB_DESC.slice(1).map((o) => o.value);
export const GNM_JOB_DESC_FALLBACK: string[] = GNM_JOB_DESC.slice(1).map((o) => o.value);

export function jobDescFallback(area: "RING_1" | "RING_2" | "RING_3" | "SE"): string[] {
  if (area === "RING_2") return RING2_JOB_DESC_FALLBACK;
  if (area === "RING_3") return RING3_JOB_DESC_FALLBACK;
  if (area === "SE") return SE_JOB_DESC_FALLBACK;
  return RING_JOB_DESC_FALLBACK;
}

/**
 * Job Description options for a dashboard edit form.
 *
 * Ring/SE modules pull the live master list for their area; DJG/GNM have no
 * master area, so they use the same static lists the entry pages offer.
 * The currently-saved value is always included so an edit never silently loses it.
 */
export function jobDescOptionsFor(
  module: "ring-satu" | "ring-dua" | "ring-tiga" | "se" | "djg" | "gnm",
  live: string[] | null,
  current?: string | null,
): Option[] {
  const fallback =
    module === "djg" ? DJG_JOB_DESC_FALLBACK
    : module === "gnm" ? GNM_JOB_DESC_FALLBACK
    : module === "se" ? SE_JOB_DESC_FALLBACK
    : module === "ring-dua" ? RING2_JOB_DESC_FALLBACK
    : module === "ring-tiga" ? RING3_JOB_DESC_FALLBACK
    : RING_JOB_DESC_FALLBACK;

  const base = live && live.length > 0 ? live : fallback;
  const values = current && current.trim() !== "" && !base.includes(current)
    ? [current, ...base]
    : base;
  return withNone(values);
}
