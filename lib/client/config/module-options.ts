"use client";

import {
  DJG_JOB_DESC,
  DJG_JOB_DESC_FALLBACK,
  DJG_MATERIAL_FILLER,
  DJG_MATERIAL_METAL,
  DJG_PRODUCT_TYPE,
  DJG_THICKNESS,
  GNM_JOB_DESC,
  GNM_JOB_DESC_FALLBACK,
  GNM_THICKNESS,
  GNM_TYPE_1,
  GNM_TYPE_2,
  MATERIAL_TYPES,
  PRODUCT_NAMES,
  SE_MATERIAL_FILLER,
  SE_MATERIAL_HOOP,
  SE_THICKNESS,
  SHIFT_OPTIONS,
  THICKNESS_OPTIONS,
  type Option,
} from "@/lib/client/config/options";

/**
 * Option catalogues for the dashboard **edit** modal.
 *
 * Values are re-used verbatim from the entry forms (`lib/client/options.ts`) so
 * an edit never writes a value the operator entry form would not produce. The
 * edit modal prepends its own blank ("- Kosong -") for nullable fields, so the
 * lists here start directly with the real stored values (`Tidak Ada Pilihan`
 * first, matching every entry select).
 */

/** Shift choices — same two values the entry `ShiftSelector` offers. */
export const SHIFT_SELECT_OPTIONS: Option[] = SHIFT_OPTIONS;

/* ── Ring 1/2/3 ─────────────────────────────────────────────────────────── */

export const RING_PRODUCT_OPTIONS: Option[] = PRODUCT_NAMES;
export const RING_MATERIAL_TYPE_OPTIONS: Option[] = MATERIAL_TYPES;
export const RING_THICKNESS_OPTIONS: Option[] = THICKNESS_OPTIONS;

export const RING_FALLBACK_JOB_DESC: string[] = [];
/* ── SE ─────────────────────────────────────────────────────────────────── */

export const SE_HOOP_OPTIONS: Option[] = SE_MATERIAL_HOOP;
export const SE_FILLER_OPTIONS: Option[] = SE_MATERIAL_FILLER;
export const SE_INNER_RING_OPTIONS: Option[] = MATERIAL_TYPES;
export const SE_OUTER_RING_OPTIONS: Option[] = MATERIAL_TYPES;
export const SE_THICKNESS_OPTIONS: Option[] = SE_THICKNESS;

/* ── DJG ────────────────────────────────────────────────────────────────── */

export const DJG_PRODUCT_TYPE_OPTIONS: Option[] = DJG_PRODUCT_TYPE;
export const DJG_THICKNESS_OPTIONS: Option[] = DJG_THICKNESS;
export const DJG_METAL_OPTIONS: Option[] = DJG_MATERIAL_METAL;
export const DJG_FILLER_OPTIONS: Option[] = DJG_MATERIAL_FILLER;

/* ── GNM ────────────────────────────────────────────────────────────────── */

export const GNM_TYPE1_OPTIONS: Option[] = GNM_TYPE_1;
export const GNM_TYPE2_OPTIONS: Option[] = GNM_TYPE_2;
export const GNM_THICKNESS_OPTIONS: Option[] = GNM_THICKNESS;

/** Static Job Description options for the two areas with no LHP master. */
export const DJG_JOB_DESC_OPTIONS: Option[] = DJG_JOB_DESC;

export const GNM_JOB_DESC_OPTIONS: Option[] = GNM_JOB_DESC;

/** Raw fallback values for callers that need plain strings. */
export { DJG_JOB_DESC_FALLBACK, GNM_JOB_DESC_FALLBACK };
