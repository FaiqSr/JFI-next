"use client";

import { Boxes, CircleDot, Disc, ShieldCheck, type LucideIcon } from "lucide-react";
import type { DataTableColumn } from "@/components/dashboard/table/DataTable";
import type { ProductionModule, ProductionRecord } from "@/lib/client/types";
import { timeColumn } from "./columns";

export interface ProductionModuleViewConfig {
  icon: LucideIcon;
  label: string;
  title: string;
  description: string;
  searchPlaceholder: string;
  columns: DataTableColumn<ProductionRecord>[];
}

const RING_BASE_COLUMNS: DataTableColumn<ProductionRecord>[] = [
  timeColumn(),
  { key: "soNo", header: "SO" },
  { key: "namaOperator", header: "Operator" },
  { key: "jobDescription", header: "Job Desc", sortable: false },
  { key: "productName", header: "Produk" },
  { key: "size", header: "Size", sortable: false },
  { key: "class", header: "Class", sortable: false },
  { key: "timeStart", header: "Mulai" },
  { key: "timeEnd", header: "Selesai" },
  { key: "finishGoodFG", header: "FG" },
];

export const PRODUCTION_MODULE_CONFIGS: Record<ProductionModule, ProductionModuleViewConfig> = {
  "ring-satu": {
    icon: Disc,
    label: "Ring 1",
    title: "Produksi Ring 1",
    description: "Lembar kerja produksi Ring 1 — produk, material, waktu kerja, dan output barang jadi.",
    searchPlaceholder: "Cari SO, Operator, Produk...",
    columns: [
      timeColumn(),
      { key: "soNo", header: "SO" },
      { key: "namaOperator", header: "Operator" },
      { key: "jobDescription", header: "Job Desc" },
      { key: "productName", header: "Produk" },
      { key: "size", header: "Size", sortable: false },
      { key: "class", header: "Class", sortable: false },
      { key: "timeStart", header: "Mulai" },
      { key: "timeEnd", header: "Selesai" },
      { key: "finishGoodFG", header: "FG" },
    ],
  },
  "ring-dua": {
    icon: CircleDot,
    label: "Ring 2",
    title: "Produksi Ring 2",
    description: "Lembar kerja produksi Ring 2 — produk, material, waktu kerja, dan output barang jadi.",
    searchPlaceholder: "Cari SO, Operator, Job Desc...",
    columns: RING_BASE_COLUMNS,
  },
  "ring-tiga": {
    icon: Disc,
    label: "Ring 3",
    title: "Produksi Ring 3",
    description: "Lembar kerja produksi Ring 3 — Job Description, material, waktu kerja, dan output barang jadi.",
    searchPlaceholder: "Cari SO, Operator, Job Desc...",
    columns: RING_BASE_COLUMNS,
  },
  se: {
    icon: ShieldCheck,
    label: "Sealing Element",
    title: "Produksi SE (Sealing Element)",
    description: "Lembar kerja produksi Sealing Element — hoop, filler, waktu kerja, dan output barang jadi.",
    searchPlaceholder: "Cari SO, Operator, Job Desc...",
    columns: [
      timeColumn(),
      { key: "soNo", header: "SO" },
      { key: "namaOperator", header: "Operator" },
      { key: "jobDescription", header: "Job Desc", sortable: false },
      { key: "size", header: "Size", sortable: false },
      { key: "class", header: "Class", sortable: false },
      { key: "hoop", header: "Hoop", sortable: false },
      { key: "filler", header: "Filler", sortable: false },
      { key: "finishGoodFG", header: "FG" },
    ],
  },
  djg: {
    icon: Boxes,
    label: "Double Jacket Gasket",
    title: "Produksi DJG (Double Jacket Gasket)",
    description: "Lembar kerja produksi Double Jacket Gasket — dimensi ID/OD, metal, filler, dan output barang jadi.",
    searchPlaceholder: "Cari SO, Operator, Job Desc...",
    columns: [
      timeColumn(),
      { key: "soNo", header: "SO" },
      { key: "namaOperator", header: "Operator" },
      { key: "jobDescription", header: "Job Desc", sortable: false },
      { key: "productName", header: "Produk" },
      { key: "typeProduct", header: "Tipe Produk", sortable: false },
      { key: "innerDiameter", header: "ID" },
      { key: "outerDiameter", header: "OD" },
      { key: "metal", header: "Metal", sortable: false },
      { key: "filler", header: "Filler", sortable: false },
      { key: "fg", header: "FG" },
    ],
  },
  gnm: {
    icon: Boxes,
    label: "Gasket Non Metal",
    title: "Produksi GNM (Gasket Non Metal)",
    description: "Lembar kerja produksi Gasket Non Metal — tipe, thickness, waktu kerja, dan output barang jadi.",
    searchPlaceholder: "Cari SO, Operator, Job Desc...",
    columns: [
      timeColumn(),
      { key: "soNo", header: "SO" },
      { key: "namaOperator", header: "Operator" },
      { key: "jobDescription", header: "Job Desc", sortable: false },
      { key: "size", header: "Size", sortable: false },
      { key: "class", header: "Class", sortable: false },
      { key: "type1", header: "Type 1", sortable: false },
      { key: "type2", header: "Type 2", sortable: false },
      { key: "thickness", header: "Thickness", sortable: false },
      { key: "finishGoodFG", header: "FG" },
    ],
  },
};
