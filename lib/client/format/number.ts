"use client";

/** Memformat angka desimal dengan lokal Indonesia; mengembalikan "-" jika kosong/NaN. */
export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return value.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Memformat bilangan bulat dengan pemisah ribuan Indonesia. */
export function formatInteger(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return value.toLocaleString("id-ID");
}

/** Memformat angka menjadi persentase dengan akhiran "%". */
export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return `${formatNumber(value, digits)}%`;
}
