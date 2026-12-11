import { toWireTimestamp } from "./timezone";

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MONTH_RE = /^\d{4}-\d{2}$/;
export const TIME_RE = /^(?:[01]?\d|2[0-3])[.:][0-5]\d$/;

export function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function isValidMonth(value: string): boolean {
  if (!MONTH_RE.test(value)) return false;
  const [y, m] = value.split("-").map(Number);
  return m >= 1 && m <= 12 && y >= 1900 && y <= 2999;
}

export function toHHMM(value: string): string {
  const digits = value.replace(/[^\d]/g, "");
  if (digits.length === 3) return `0${digits[0]}:${digits.slice(1)}`;
  if (digits.length === 4) return `${digits.slice(0, 2)}:${digits.slice(2)}`;
  return value.replace(".", ":");
}

export interface PaginationInput {
  page: number;
  pageSize: number;
}

export interface PaginationOptions {
  defaultPageSize?: number;
  maxPageSize?: number;
}

export function parsePagination(
  searchParams: URLSearchParams,
  { defaultPageSize = 15, maxPageSize = 100 }: PaginationOptions = {},
): PaginationInput {
  const rawPage = searchParams.get("page");
  const rawSize = searchParams.get("pageSize");

  const pageNum = Number.parseInt(rawPage ?? "1", 10);
  const sizeNum = Number.parseInt(rawSize ?? String(defaultPageSize), 10);

  const page = Number.isFinite(pageNum) ? Math.max(1, pageNum) : 1;
  const pageSize = Number.isFinite(sizeNum)
    ? Math.min(maxPageSize, Math.max(1, sizeNum))
    : defaultPageSize;

  return { page, pageSize };
}

export interface DateFilter {
  from?: string;
  to?: string;
}

export function parseDateFilter(
  searchParams: URLSearchParams,
): { filter: DateFilter; error?: string } {
  const from = searchParams.get("dateFrom") ?? undefined;
  const to = searchParams.get("dateTo") ?? undefined;

  if (from && !isValidDate(from)) {
    return { filter: {}, error: "dateFrom must be a valid date in YYYY-MM-DD format" };
  }
  if (to && !isValidDate(to)) {
    return { filter: {}, error: "dateTo must be a valid date in YYYY-MM-DD format" };
  }
  return { filter: { from, to } };
}

export function parseJobDescFilter(searchParams: URLSearchParams): string[] | undefined {
  return parseMultiValueFilter(searchParams, "jobDesc");
}

export function parseMultiValueFilter(
  searchParams: URLSearchParams,
  key: string,
): string[] | undefined {
  const values = searchParams
    .getAll(key)
    .map((v) => v.trim())
    .filter((v) => v.length > 0);
  if (values.length === 0) return undefined;
  return Array.from(new Set(values));
}

export function parseShiftFilter(searchParams: URLSearchParams): number | undefined {
  const raw = searchParams.get("shift");
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 3 ? n : undefined;
}

export function parseBoolFlag(searchParams: URLSearchParams, key: string): boolean | undefined {
  const raw = searchParams.get(key);
  if (raw === "1" || raw === "true") return true;
  return undefined;
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (m) => `\\${m}`);
}

export function normalizeJobdesc(value: string): string {
  return value.trim().replace(/\s+/g, " ").toUpperCase();
}

export function normalizeSize(raw: string | null | undefined): string {
  if (raw == null) return "";
  let value = String(raw)
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u301D\u301E]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'");
  value = value.replace(/\s+/g, " ").trim().toUpperCase();
  value = value.replace(/\bDN\s+/g, "DN");
  value = value.replace(/(\d)\s+([A-Z])\b/g, "$1$2");
  value = value.replace(/\s+\//g, "/");
  return value;
}

export function strOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s === "" ? null : s;
}

export function timeToHHMM(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) {

    const hhmm = value.toISOString().slice(11, 16);
    return hhmm || null;
  }
  const s = String(value);
  return s.length >= 5 ? s.slice(0, 5) : s;
}

export function toDateOnly(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return toWireTimestamp(value)?.slice(0, 10) ?? null;
  const s = String(value);
  if (s.includes("T")) return s.slice(0, 10);
  return s.slice(0, 10);
}
