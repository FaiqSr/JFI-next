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

export const MATERIAL_TYPES: Option[] = withNone([
  "STAINLESS STEEL",
  "CARBON STEEL",
  "GALVANIZED",
  "DUPLEX",
  "MONEL",
]);

export const PRODUCT_NAMES: Option[] = withNone([
  'RING OR 2"',
  'RING OR 3"',
  'RING OR 4"',
  'RING OR 6"',
  'RING IR 2"',
  'RING IR 3"',
  'RING IR 4"',
  'RING IR 6"',
  'RING SOLID 2"',
  'RING SOLID 3"',
  'RING SOLID 4"',
  'RING SOLID 6"',
]);

export const THICKNESS_OPTIONS: Option[] = withNone([
  "1.5 MM",
  "2 MM",
  "3 MM",
  "4 MM",
  "5 MM",
  "6 MM",
  "8 MM",
  "10 MM",
]);

export const HOOP_OPTIONS: Option[] = withNone(["SS304", "SS316", "CS", "DUPLEX"]);
export const FILLER_OPTIONS: Option[] = withNone(["GRAPHITE", "PTFE", "NON ASBESTOS", "CERAMIC"]);
export const INNER_RING_OPTIONS: Option[] = withNone(["SS304", "SS316", "CS"]);
export const OUTER_RING_OPTIONS: Option[] = withNone(["SS304", "SS316", "CS"]);

export const DJG_JOB_DESC: string[] = [
  "P. PRESS 1",
  "P. PRESS 2",
  "BUBUT 1",
  "CNC 1",
  "GERINDA 1",
  "BOR 1",
  "PLASMA",
];

export const GNM_JOB_DESC: string[] = [
  "P. PRESS 1",
  "P. PRESS 2",
  "BUBUT 1",
  "CNC 1",
  "GERINDA 1",
  "BOR 1",
];

export const DJG_TYPE_PRODUCT: Option[] = withNone([
  "TYPE A",
  "TYPE B",
  "TYPE C",
  "TYPE D",
  "SPECIAL",
]);

export const DJG_METAL: Option[] = withNone(["SS304", "SS316", "CS", "MONEL"]);
export const DJG_FILLER: Option[] = withNone(["GRAPHITE", "PTFE", "NON ASBESTOS", "CERAMIC"]);

export const GNM_TYPE1: Option[] = withNone(["NON ASBESTOS", "PTFE", "GRAPHITE", "RUBBER"]);
export const GNM_TYPE2: Option[] = withNone(["SHEET", "MOULDED", "CUT"]);

export const RING_JOB_DESC_FALLBACK: string[] = [
  "P. PRESS 1",
  "P. PRESS 2",
  "P. PRESS 3",
  "P. PRESS 4",
  "BUBUT 1",
  "BUBUT 2",
  "CNC 1",
  "CNC 2",
  "CNC 3",
  "GERINDA 1",
  "GERINDA 2",
  "BOR 1",
  "BOR 2",
  "PLASMA",
];

export const SE_JOB_DESC_FALLBACK: string[] = RING_JOB_DESC_FALLBACK;

export function jobDescFallback(area: "RING_1" | "RING_2" | "RING_3" | "SE"): string[] {
  return area === "SE" ? SE_JOB_DESC_FALLBACK : RING_JOB_DESC_FALLBACK;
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
    module === "djg" ? DJG_JOB_DESC
    : module === "gnm" ? GNM_JOB_DESC
    : module === "se" ? SE_JOB_DESC_FALLBACK
    : RING_JOB_DESC_FALLBACK;

  const base = live && live.length > 0 ? live : fallback;
  const values = current && current.trim() !== "" && !base.includes(current)
    ? [current, ...base]
    : base;
  return withNone(values);
}
