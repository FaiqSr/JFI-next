"use client";

import * as XLSX from "xlsx";
import { getModuleExport } from "@/lib/client/api";
import { buildExportRows } from "@/lib/client/config/export-columns";
import type { ProductionModule } from "@/lib/client/types";

export async function exportProductionExcel(
  module: ProductionModule,
  label: string,
  params: {
    search: string;
    dateFrom: string;
    dateTo: string;
    jobDesc: string[];
    shift?: number;
    hasReject?: boolean;
    productName?: string[];
  },
): Promise<void> {
  const result = await getModuleExport(module, {
    search: params.search || undefined,
    dateFrom: params.dateFrom || undefined,
    dateTo: params.dateTo || undefined,
    jobDesc: params.jobDesc.length > 0 ? params.jobDesc : undefined,
    shift: params.shift,
    hasReject: params.hasReject,
    productName: params.productName && params.productName.length > 0 ? params.productName : undefined,
  });

  if (result.data.length === 0) {
    throw new Error("Tidak ada data untuk diekspor pada filter ini.");
  }

  const sheetRows = buildExportRows(module, result.data);
  const sheet = XLSX.utils.json_to_sheet(sheetRows);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, label.slice(0, 31));
  const stamp = new Date().toISOString().slice(0, 10);
  const safeLabel = label.replace(/[^\w-]+/g, "_");
  XLSX.writeFile(book, `${safeLabel}_produksi_${stamp}.xlsx`);

  if (result.truncated) {
    throw new Error(
      "Data melebihi batas ekspor — hanya sebagian baris disertakan. Persempit rentang tanggal.",
    );
  }
}
