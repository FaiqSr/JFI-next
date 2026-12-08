"use client";

export type DateQuickPreset = "today" | "7d" | "30d";

/** Mengubah objek `Date` lokal menjadi string `YYYY-MM-DD`. */
export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Mengubah tanggal `YYYY-MM-DD` menjadi `DD/MM/YYYY` untuk tampilan tabel & ekspor. */
export function formatDateId(isoDate: string | null | undefined): string {
  return isoDate ? isoDate.split("-").reverse().join("/") : "-";
}

/** Mengembalikan bulan berjalan dalam format `YYYY-MM`. */
export function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/** Mengembalikan tahun berjalan sebagai string `YYYY`. */
export function getCurrentYear(): string {
  return String(new Date().getFullYear());
}

/** Menghasilkan rentang tanggal awal hingga akhir bulan dari string `YYYY-MM`. */
export function getMonthDateRange(month: string): { from: string; to: string } {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
}

/** Menghitung rentang `dateFrom`–`dateTo` untuk preset cepat (hari ini, 7 hari, 30 hari). */
export function getQuickDateRange(preset: DateQuickPreset): { dateFrom: string; dateTo: string } {
  const today = new Date();
  const dateTo = toIsoDate(today);
  if (preset === "today") return { dateFrom: dateTo, dateTo };
  const start = new Date(today);
  start.setDate(today.getDate() - (preset === "7d" ? 6 : 29));
  return { dateFrom: toIsoDate(start), dateTo };
}
