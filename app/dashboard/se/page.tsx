"use client";

import { ShieldCheck } from "lucide-react";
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
  { key: "hoop", header: "Hoop", sortable: false },
  { key: "filler", header: "Filler", sortable: false },
  { key: "finishGoodFG", header: "FG" },
];

export default function Page() {
  return (
    <ProductionModuleView
      module="se"
      icon={ShieldCheck}
      label="Sealing Element"
      title="Produksi SE (Sealing Element)"
      description="Lembar kerja produksi Sealing Element — hoop, filler, waktu kerja, dan output barang jadi."
      searchPlaceholder="Cari SO, Operator, Job Desc..."
      columns={COLUMNS}
    />
  );
}
