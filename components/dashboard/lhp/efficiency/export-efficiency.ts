"use client";

import * as XLSX from "xlsx";
import { formatDateId } from "@/lib/client/format/date";
import type { EfficiencyResponse, EfficiencyView, LhpArea } from "@/lib/client/types";
import { formatEfficiencyCell, type EfficiencyColumn } from "./columns";

export function exportEfficiencyExcel({
  report,
  columns,
  entity,
  view,
  area,
  isHours,
  hasSelection,
}: {
  report: EfficiencyResponse;
  columns: EfficiencyColumn[];
  entity: "machine" | "operator";
  view: EfficiencyView;
  area: LhpArea;
  isHours: boolean;
  hasSelection: boolean;
}): void {
  const entityLabel = entity === "machine" ? "Mesin" : "Operator";
  const rows = report.data.map((row, index) => {
    const out: Record<string, string | number> = {};
    if (hasSelection) {
      out.Tanggal = formatDateId(row.date);
    } else {
      out["No."] = index + 1;
      out[entity === "machine" ? "Mesin / Proses" : "Nama Operator"] = row.name;
      if (entity === "operator") {
        out["MC / Proses"] = row.machineName ?? row.machineNames.join(", ");
      }
    }
    for (const column of columns) {
      out[column.label] = formatEfficiencyCell(row, column, isHours);
    }
    return out;
  });

  const sheet = XLSX.utils.json_to_sheet(rows);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, `Efisiensi ${entityLabel}`);
  XLSX.writeFile(book, `Efisiensi_${entity}_${view}_${area}.xlsx`);
}
