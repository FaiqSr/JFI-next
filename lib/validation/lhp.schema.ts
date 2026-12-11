import { z } from "zod";
import { LHP_AREAS } from "../constants";

export const NORMAL_SCHEMA = z
  .object({
    area: z.enum(LHP_AREAS, { message: "area: Required" }),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
    search: z.string().max(200).optional(),
    shift: z.coerce.number().int().min(1).max(3).optional(),
    page: z.coerce.number().int().min(1).max(1_000_000).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const EXPORT_SCHEMA = z
  .object({
    area: z.enum(LHP_AREAS, { message: "area: Required" }),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
    search: z.string().max(200).optional(),
    shift: z.coerce.number().int().min(1).max(3).optional(),
    page: z.coerce.number().int().min(1).max(1_000_000).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const MASTER_CATALOG_SCHEMA = z
  .object({
    area: z.enum(LHP_AREAS),
  })
  .strict();

export const OEE_SCHEMA = z
  .object({
    area: z.enum([...LHP_AREAS, "ALL"], { message: "area: Required" }),
    month: z.string().optional(),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
    search: z.string().max(200).optional(),
  })
  .strict();

export const OEE_HISTORY_SCHEMA = z
  .object({
    area: z.enum([...LHP_AREAS, "ALL"], { message: "area: Required" }),
    year: z.string().regex(/^\d{4}$/, "year must be YYYY"),
    search: z.string().max(200).optional(),
  })
  .strict();

export const MASTER_LIST_SCHEMA = z
  .object({
    area: z.enum(LHP_AREAS, { message: "area: Required" }),
    search: z.string().max(200).optional(),
    namaMc: z.string().max(100).optional(),
    hasSt: z.enum(["yes", "no"]).optional(),
    status: z.enum(["mapped", "draft"]).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const KODE_KEY_SCHEMA = z.object({
  area: z.enum(LHP_AREAS),
  kode: z.string().min(1, "kode is required"),
  sizeNorm: z.string().optional(),
  proses: z.string().optional(),
});

export const KODE_WRITE_SCHEMA = z.object({
  area: z.enum(LHP_AREAS),
  kode: z.string().min(1, "kode is required"),
  sizeNorm: z.string().optional(),
  proses: z.string().optional(),
  namaMc: z.string().min(1, "nama_mc is required"),
  size: z.string().optional(),
  className: z.string().nullable().optional(),
  st: z.union([z.number(), z.null()]).optional(),
});

export const KODE_UPDATE_SCHEMA = z.object({
  key: KODE_KEY_SCHEMA,
  data: KODE_WRITE_SCHEMA,
});

export const MESIN_ALIAS_KEY_SCHEMA = z.object({
  area: z.enum(LHP_AREAS),
  jobdescNorm: z.string().optional(),
  jobdesc: z.string().optional(),
});

export const MESIN_ALIAS_WRITE_SCHEMA = z.object({
  area: z.enum(LHP_AREAS),
  jobdesc: z.string().optional(),
  jobdescNorm: z.string().optional(),
  namaMc: z.string().optional(),
});

export const MESIN_ALIAS_UPDATE_SCHEMA = z.object({
  key: MESIN_ALIAS_KEY_SCHEMA,
  data: MESIN_ALIAS_WRITE_SCHEMA,
});

export const ENTITY_SCHEMA = z.enum(["machine", "operator"]);
export const VIEW_SCHEMA = z.enum(["entities", "daily", "recap"]);

export const EFFICIENCY_SCHEMA = z
  .object({
    area: z.enum(LHP_AREAS, { message: "area: Required" }),
    entity: ENTITY_SCHEMA,
    month: z.string().optional(),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
    search: z.string().max(200).optional(),
    page: z.coerce.number().int().min(1).max(1_000_000).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional(),
    entityKey: z.string().max(2048).optional(),
    machineKey: z.string().max(2048).optional(),
  })
  .strict();

export type NormalQuery = z.infer<typeof NORMAL_SCHEMA>;
export type EfficiencyQuery = z.infer<typeof EFFICIENCY_SCHEMA>;
export type KodeWrite = z.infer<typeof KODE_WRITE_SCHEMA>;
export type MesinAliasWrite = z.infer<typeof MESIN_ALIAS_WRITE_SCHEMA>;
