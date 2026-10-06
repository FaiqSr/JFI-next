import { z } from "zod";
import { isNone, NONE_OPTION } from "../constants";

/**
 * Production entry DTOs — ported from csServices `lib/validation` + schemas.
 * Strict by default: undeclared keys are rejected.
 */

const TIME_PATTERN = /^(?:[01]?\d|2[0-3])[.:][0-5]\d$/;

export function toHHMM(value: string): string {
  const digits = value.replace(/[^\d]/g, "");
  if (digits.length === 3) return `0${digits[0]}:${digits.slice(1)}`;
  if (digits.length === 4) return `${digits.slice(0, 2)}:${digits.slice(2)}`;
  return value.replace(".", ":");
}

const timeField = z
  .string({ message: "Waktu wajib diisi" })
  .regex(TIME_PATTERN, "Format waktu harus HH:MM")
  .transform(toHHMM);

const optionalText = z.string().nullable().optional();
const optionalInt = z.number().int().nullable().optional();
/** Activity minutes accept any non-negative number (legacy behaviour). */
const optionalNumber = z.number().nullable().optional();

const shiftField = z
  .number({ message: "Shift wajib dipilih (Shift 1 atau Shift 2)" })
  .int()
  .min(1, "Shift wajib dipilih (Shift 1 atau Shift 2)")
  .max(2, "Shift wajib dipilih (Shift 1 atau Shift 2)");

/* ─────────────────────────────── Ring 1/2/3 ─────────────────────────────── */

/**
 * Base object shape (no refinements). Kept separate so the update schema can be
 * derived with `.partial()` — zod refuses `.partial()` on schemas that already
 * carry a `.superRefine()`.
 */
export const ringBaseShape = z.object({
  jobDescription: z.string(),
  notedJobdesc: optionalText,
  materialNoted: optionalText,
  soNo: z.string().min(1, "SO Number wajib diisi"),
  materialType: z.string(),
  productName: z.string(),
  size: z.string().min(1, "Size wajib diisi"),
  class: z.string().min(1, "Class wajib diisi"),
  thickness: optionalText,
  notedSizeOdId: optionalText,
  timeStart: timeField,
  timeEnd: timeField,
  gantiOrderA: optionalNumber,
  repairB: optionalNumber,
  materialTungguC: optionalNumber,
  operatorD: optionalNumber,
  maintenanceE: optionalNumber,
  checkingF: optionalNumber,
  finishGoodFG: optionalNumber,
  reject: optionalInt,
  shift: shiftField,
  timeNote: optionalText,
});

export const ringCreateSchema = ringBaseShape.superRefine((data, ctx) => {
  if (isNone(data.jobDescription) && isNone(data.notedJobdesc)) {
    ctx.addIssue({
      code: "custom",
      path: ["notedJobdesc"],
      message: "Noted Jobdesc wajib diisi saat Job Description Tidak Ada Pilihan",
    });
  }
  if ((isNone(data.productName) || isNone(data.materialType)) && isNone(data.materialNoted)) {
    ctx.addIssue({
      code: "custom",
      path: ["materialNoted"],
      message: "Material Noted wajib diisi saat Product/Material Type Tidak Ada Pilihan",
    });
  }
  if (isNone(data.thickness) && isNone(data.notedSizeOdId)) {
    ctx.addIssue({
      code: "custom",
      path: ["notedSizeOdId"],
      message: "Noted Size wajib diisi saat Thickness Tidak Ada Pilihan",
    });
  }
});

/* ─────────────────────────────── SE ─────────────────────────────── */

export const seBaseShape = z.object({
  soNo: z.string().min(1, "SO Number wajib diisi"),
  jobDescription: z.string(),
  size: z.string().min(1, "Size wajib diisi"),
  class: z.string().min(1, "Class wajib diisi"),
  hoop: optionalText,
  filler: optionalText,
  innerRing: optionalText,
  outerRing: optionalText,
  thickness: optionalText,
  notedMaterial: optionalText,
  notedSizeOdId: optionalText,
  notedJobdesc: optionalText,
  timeStart: timeField,
  timeEnd: timeField,
  gantiOrderA: optionalNumber,
  repairB: optionalNumber,
  materialTungguC: optionalNumber,
  operatorD: optionalNumber,
  maintenanceE: optionalNumber,
  checkingF: optionalNumber,
  finishGoodFG: optionalNumber,
  reject: optionalInt,
  shift: shiftField,
  timeNote: optionalText,
});

export const seCreateSchema = seBaseShape.superRefine((data, ctx) => {
  if (isNone(data.jobDescription) && isNone(data.notedJobdesc)) {
    ctx.addIssue({
      code: "custom",
      path: ["notedJobdesc"],
      message: "Noted Jobdesc wajib diisi saat Job Description Tidak Ada Pilihan",
    });
  }
  const anyMaterialNone =
    isNone(data.hoop) ||
    isNone(data.filler) ||
    isNone(data.innerRing) ||
    isNone(data.outerRing) ||
    isNone(data.thickness);
  if (anyMaterialNone && isNone(data.notedMaterial)) {
    ctx.addIssue({
      code: "custom",
      path: ["notedMaterial"],
      message:
        "Material Noted wajib diisi saat Material (HOOP/FILLER/IR/OR/Thickness) Tidak Ada Pilihan",
    });
  }
});

/* ─────────────────────────────── DJG (no shift/reject/stops) ─────────────────────────────── */

export const djgBaseShape = z.object({
  productName: z.string().min(1, "Product Name wajib diisi"),
  soNo: z.string().min(1, "SO Number wajib diisi"),
  jobDescription: z.string(),
  typeProduct: z.string(),
  innerDiameter: optionalText,
  outerDiameter: optionalText,
  thickness: optionalText,
  timeStart: timeField,
  timeEnd: timeField,
  fg: optionalNumber,
  rework: optionalNumber,
  metal: optionalText,
  filler: optionalText,
  notedJobdesc: optionalText,
  notedSizeOdId: optionalText,
  materialNoted: optionalText,
  timeNote: optionalText,
});

export const djgCreateSchema = djgBaseShape.superRefine((data, ctx) => {
  if (isNone(data.jobDescription) && isNone(data.notedJobdesc)) {
    ctx.addIssue({
      code: "custom",
      path: ["notedJobdesc"],
      message: "Noted Jobdesc wajib diisi saat Job Description Tidak Ada Pilihan",
    });
  }
  if ((isNone(data.typeProduct) || isNone(data.thickness)) && isNone(data.notedSizeOdId)) {
    ctx.addIssue({
      code: "custom",
      path: ["notedSizeOdId"],
      message: "Noted Size wajib diisi saat Produk Type/Thickness Tidak Ada Pilihan",
    });
  }
  if ((isNone(data.metal) || isNone(data.filler)) && isNone(data.materialNoted)) {
    ctx.addIssue({
      code: "custom",
      path: ["materialNoted"],
      message: "Material Noted wajib diisi saat METAL/FILLER Tidak Ada Pilihan",
    });
  }
});

/* ─────────────────────────────── GNM ─────────────────────────────── */

export const gnmBaseShape = z.object({
  soNo: z.string().min(1, "SO Number wajib diisi"),
  jobDescription: z.string(),
  size: z.string().min(1, "Size wajib diisi"),
  class: z.string().min(1, "Class wajib diisi"),
  type1: optionalText,
  type2: optionalText,
  thickness: optionalText,
  materialNoted: optionalText,
  notedJobdesc: optionalText,
  notedSizeOdId: optionalText,
  timeStart: timeField,
  timeEnd: timeField,
  gantiOrderA: optionalNumber,
  repairB: optionalNumber,
  materialTungguC: optionalNumber,
  operatorD: optionalNumber,
  maintenanceE: optionalNumber,
  checkingF: optionalNumber,
  finishGoodFG: optionalNumber,
  reject: optionalInt,
  shift: shiftField,
  timeNote: optionalText,
});

export const gnmCreateSchema = gnmBaseShape.superRefine((data, ctx) => {
  if (isNone(data.jobDescription) && isNone(data.notedJobdesc)) {
    ctx.addIssue({
      code: "custom",
      path: ["notedJobdesc"],
      message: "Noted Jobdesc wajib diisi saat Job Description Tidak Ada Pilihan",
    });
  }
  if (
    (isNone(data.type1) || isNone(data.type2) || isNone(data.thickness)) &&
    isNone(data.notedSizeOdId)
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["notedSizeOdId"],
      message: "Noted Size wajib diisi saat Product Type/Thickness Tidak Ada Pilihan",
    });
  }
});

export const MODULE_SCHEMAS = {
  "ring-satu": ringCreateSchema,
  "ring-dua": ringCreateSchema,
  "ring-tiga": ringCreateSchema,
  se: seCreateSchema,
  djg: djgCreateSchema,
  gnm: gnmCreateSchema,
} as const;

/**
 * Update schemas: a partial of the base shape (NOT of the create schema).
 *
 * Two reasons the base shape is used:
 *  1. The edit form submits only the fields the user touched (see `toPayload`),
 *     so requiring every field would reject all partial edits.
 *  2. zod refuses `.partial()` on a schema that already has `.superRefine()`.
 *
 * The cross-field "note required when NONE is chosen" rules are re-applied to the
 * merged record in `produksi.service.updateEntry`, so they are not lost.
 */
export const MODULE_UPDATE_SCHEMAS = {
  "ring-satu": ringBaseShape.partial(),
  "ring-dua": ringBaseShape.partial(),
  "ring-tiga": ringBaseShape.partial(),
  se: seBaseShape.partial(),
  djg: djgBaseShape.partial(),
  gnm: gnmBaseShape.partial(),
} as const;

export type RingPayload = z.infer<typeof ringCreateSchema>;
export type SePayload = z.infer<typeof seCreateSchema>;
export type DjgPayload = z.infer<typeof djgCreateSchema>;
export type GnmPayload = z.infer<typeof gnmCreateSchema>;

void NONE_OPTION;
