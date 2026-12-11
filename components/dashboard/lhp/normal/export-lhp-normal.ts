"use client";

import * as XLSX from "xlsx";
import { getLhpExport } from "@/lib/client/api";
import type { LhpArea } from "@/lib/client/types";

export async function exportLhpNormalExcel({
  area,
  dateFrom,
  dateTo,
  search,
  shift,
}: {
  area: LhpArea;
  dateFrom: string;
  dateTo: string;
  search: string;
  shift?: number;
}): Promise<void> {
  const result = await getLhpExport({
    area,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    search: search || undefined,
    shift,
  });

  const rows = result.data.map((row, index) => ({
    "NO.": index + 1,
    SO: row.soNo ?? "",
    KODE: row.kode ?? "",
    TANGGAL: row.tanggal ?? "",
    SHIFT: row.shift ?? "",
    "SHIFT (turunan)": row.shiftSource === "DERIVED" ? "ya" : "",
    START: row.start ?? "",
    STOP: row.stop ?? "",
    "NAMA OPERATOR": row.namaOperator ?? "",
    "NAMA MESIN": row.namaMesin ?? "",
    "PROSES PRODUKSI": row.prosesProduksi ?? "",
    "JAM KERJA": row.jamKerja,
    MENIT: row.menit,
    A: row.a ?? "",
    B: row.b ?? "",
    C: row.c ?? "",
    D: row.d ?? "",
    E: row.e ?? "",
    F: row.f ?? "",
    "TOTAL STOP": row.totalStop,
    "JAM PRODUKSI": row.jamProduksi,
    "OR/IR": row.orIr ?? "",
    SIZE: row.size ?? "",
    CLASS: row.class ?? "",
    QTY: row.qty,
    KETERANGAN: row.timeNote ?? "",
    ST: row.st == null ? "" : Number(row.st.toFixed(3)),
    "ST + Margin": row.stMargin == null ? "" : Number(row.stMargin.toFixed(3)),
    Reject: row.reject ?? "",
    "Eff Production Ratio": `${row.effProductionRatio}%`,
    Produktivitas: `${Number(row.produktivitas).toFixed(3)}%`,
    Eff: `${Number(row.eff).toFixed(3)}%`,
  }));

  const sheet = XLSX.utils.json_to_sheet(rows);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "LHP");
  XLSX.writeFile(book, `LHP_${area}_${dateFrom || "awal"}_${dateTo || "kini"}.xlsx`);
}
