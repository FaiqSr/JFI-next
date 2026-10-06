"use client";

import { NONE_OPTION } from "@/lib/constants";

/**
 * "Tidak Ada Pilihan" companion-note rules — ported from entry `lib/notedHints.ts`.
 * Each rule maps a select field to the note field it forces.
 */

export interface NotedRule {
  /** The select field whose NONE value forces the note. */
  field: string;
  /** The note field that becomes required + hinted. */
  noteField: string;
  /** Short hint text shown under the note field. */
  hint: string;
}

export function isNoneValue(value: string | null | undefined): boolean {
  if (!value) return true;
  return value.trim().toUpperCase() === NONE_OPTION.toUpperCase();
}

function rule(field: string, noteField: string, hint: string): NotedRule {
  return { field, noteField, hint };
}

export const ringNotedHints: NotedRule[] = [
  rule("jobDescription", "notedJobdesc", "Job Description = Tidak Ada Pilihan, isi catatan job desc."),
  rule("productName", "materialNoted", "Product = Tidak Ada Pilihan, isi catatan material."),
  rule("materialType", "materialNoted", "Material Type = Tidak Ada Pilihan, isi catatan material."),
  rule("thickness", "notedSizeOdId", "Thickness = Tidak Ada Pilihan, isi catatan size/OD/ID."),
];

export const seNotedHints: NotedRule[] = [
  rule("jobDescription", "notedJobdesc", "Job Description = Tidak Ada Pilihan, isi catatan job desc."),
  rule("hoop", "notedMaterial", "HOOP = Tidak Ada Pilihan, isi catatan material."),
  rule("filler", "notedMaterial", "FILLER = Tidak Ada Pilihan, isi catatan material."),
  rule("innerRing", "notedMaterial", "Inner Ring = Tidak Ada Pilihan, isi catatan material."),
  rule("outerRing", "notedMaterial", "Outer Ring = Tidak Ada Pilihan, isi catatan material."),
  rule("thickness", "notedMaterial", "Thickness = Tidak Ada Pilihan, isi catatan material."),
];

export const djgNotedHints: NotedRule[] = [
  rule("jobDescription", "notedJobdesc", "Job Description = Tidak Ada Pilihan, isi catatan job desc."),
  rule("typeProduct", "notedSizeOdId", "Type Product = Tidak Ada Pilihan, isi catatan size/OD/ID."),
  rule("thickness", "notedSizeOdId", "Thickness = Tidak Ada Pilihan, isi catatan size/OD/ID."),
  rule("metal", "materialNoted", "METAL = Tidak Ada Pilihan, isi catatan material."),
  rule("filler", "materialNoted", "FILLER = Tidak Ada Pilihan, isi catatan material."),
];

export const gnmNotedHints: NotedRule[] = [
  rule("jobDescription", "notedJobdesc", "Job Description = Tidak Ada Pilihan, isi catatan job desc."),
  rule("type1", "notedSizeOdId", "Type 1 = Tidak Ada Pilihan, isi catatan size/OD/ID."),
  rule("type2", "notedSizeOdId", "Type 2 = Tidak Ada Pilihan, isi catatan size/OD/ID."),
  rule("thickness", "notedSizeOdId", "Thickness = Tidak Ada Pilihan, isi catatan size/OD/ID."),
];

export const NOTED_RULES = {
  ring: ringNotedHints,
  se: seNotedHints,
  djg: djgNotedHints,
  gnm: gnmNotedHints,
} as const;

/** Returns the active note rules for the current form state. */
export function activeNotedRules(
  rules: NotedRule[],
  state: Record<string, unknown>,
): NotedRule[] {
  return rules.filter((r) => isNoneValue(state[r.field] as string | null | undefined));
}

/** The set of note fields currently required. */
export function requiredNoteFields(
  rules: NotedRule[],
  state: Record<string, unknown>,
): Set<string> {
  return new Set(activeNotedRules(rules, state).map((r) => r.noteField));
}
