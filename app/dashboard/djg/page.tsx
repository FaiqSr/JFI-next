"use client";

import { Boxes } from "lucide-react";
import { ProductionModuleView, timeColumn } from "@/components/dashboard/production/ProductionModuleView";
import type { DataTableColumn } from "@/components/dashboard/table/DataTable";
import type { ProductionRecord } from "@/lib/client/types";

const COLUMNS: DataTableColumn<ProductionRecord>[] = [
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
];

export default function Page() {
  return (
    <ProductionModuleView
      module="djg"
      icon={Boxes}
      label="Double Jacket Gasket"
      title="Produksi DJG (Double Jacket Gasket)"
      description="Lembar kerja produksi Double Jacket Gasket — dimensi ID/OD, metal, filler, dan output barang jadi."
      searchPlaceholder="Cari SO, Operator, Job Desc..."
      columns={COLUMNS}
    />
  );
}
