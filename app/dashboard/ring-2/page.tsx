"use client";

import { CircleDot } from "lucide-react";
import { ProductionModuleView, timeColumn } from "@/components/dashboard/production/ProductionModuleView";
import type { DataTableColumn } from "@/components/dashboard/table/DataTable";
import type { ProductionRecord } from "@/lib/client/types";

const COLUMNS: DataTableColumn<ProductionRecord>[] = [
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

export default function Page() {
  return (
    <ProductionModuleView
      module="ring-dua"
      icon={CircleDot}
      label="Ring 2"
      title="Produksi Ring 2"
      description="Lembar kerja produksi Ring 2 — produk, material, waktu kerja, dan output barang jadi."
      searchPlaceholder="Cari SO, Operator, Job Desc..."
      columns={COLUMNS}
    />
  );
}
