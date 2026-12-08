"use client";

import { Disc } from "lucide-react";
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
      module="ring-tiga"
      icon={Disc}
      label="Ring 3"
      title="Produksi Ring 3"
      description="Lembar kerja produksi Ring 3 — Job Description, material, waktu kerja, dan output barang jadi."
      searchPlaceholder="Cari SO, Operator, Job Desc..."
      columns={COLUMNS}
    />
  );
}
