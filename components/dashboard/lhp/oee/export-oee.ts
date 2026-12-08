"use client";

import * as XLSX from "xlsx";
import type { LhpAreaSelection, OeeAverage, OeeResponse } from "@/lib/client/types";
import { formatOeeCell, OEE_COLUMNS } from "./columns";

export function exportOeeExcel({
  report,
  average,
  area,
  dateFrom,
  dateTo,
}: {
  report: OeeResponse;
  average: OeeAverage | null;
  area: LhpAreaSelection;
  dateFrom: string;
  dateTo: string;
}): void {
  const rows = report.data.map((row, index) => {
    const out: Record<string, string | number> = { "No.": index + 1, Machine: row.machine };
    for (const column of OEE_COLUMNS) out[column.header] = formatOeeCell(row, column);
    return out;
  });

  if (average) {
    const avgRow: Record<string, string | number> = { "No.": "—", Machine: "RATA-RATA" };
    for (const column of OEE_COLUMNS) avgRow[column.header] = formatOeeCell(average, column);
    rows.push(avgRow);
  }

  const sheet = XLSX.utils.json_to_sheet(rows);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "OEE");
  XLSX.writeFile(book, `OEE_${area}_${dateFrom}_${dateTo}.xlsx`);
}
