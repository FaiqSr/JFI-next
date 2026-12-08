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
  { key: "size", header: "Size", sortable: false },
  { key: "class", header: "Class", sortable: false },
  { key: "type1", header: "Type 1", sortable: false },
  { key: "type2", header: "Type 2", sortable: false },
  { key: "thickness", header: "Thickness", sortable: false },
  { key: "finishGoodFG", header: "FG" },
];

export default function Page() {
  return (
    <ProductionModuleView
      module="gnm"
      icon={Boxes}
      label="Gasket Non Metal"
      title="Produksi GNM (Gasket Non Metal)"
      description="Lembar kerja produksi Gasket Non Metal — tipe, thickness, waktu kerja, dan output barang jadi."
      searchPlaceholder="Cari SO, Operator, Job Desc..."
      columns={COLUMNS}
    />
  );
}
