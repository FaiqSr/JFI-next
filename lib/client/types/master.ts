import type { LhpArea } from "./lhp";

export interface KodeLhpRow {
  area: LhpArea;
  kode: string;
  sizeNorm: string;
  proses: string;
  namaMc: string;
  size: string;
  className: string | null;
  st: number | null;
  updatedAt: string;
}

export interface MesinAliasRow {
  area: LhpArea;
  jobdescNorm: string;
  namaMc: string;
  updatedAt: string;
}
