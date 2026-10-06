import { SHIFT_BOUNDARIES } from "../constants";

/**
 * Shift resolution — ported from csServices `lib/lhp/shift.ts`.
 * Boundaries: 07:00–14:59 -> 1, 15:00–22:59 -> 2, 23:00–06:59 -> 3.
 */

export function deriveShift(timeStart: string | null | undefined): number | null {
  if (!timeStart) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(String(timeStart));
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const total = h * 60 + min;

  if (total >= SHIFT_BOUNDARIES.SHIFT_1_START && total < SHIFT_BOUNDARIES.SHIFT_2_START) return 1;
  if (total >= SHIFT_BOUNDARIES.SHIFT_2_START && total < SHIFT_BOUNDARIES.SHIFT_3_START) return 2;
  return 3;
}

export type ShiftSource = "INPUT" | "DERIVED";

export function resolveShift(
  shift: number | null | undefined,
  timeStart: string | null | undefined,
): { shift: number | null; shiftSource: ShiftSource | null } {
  if (shift === 1 || shift === 2 || shift === 3) {
    return { shift, shiftSource: "INPUT" };
  }
  const derived = deriveShift(timeStart);
  if (derived === null) return { shift: null, shiftSource: null };
  return { shift: derived, shiftSource: "DERIVED" };
}
