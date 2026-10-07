"use client";

/** Time utilities — ported from entry `utils/time.ts`. */

export function nowHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export function isValidTime(value: string): boolean {
  return /^(?:[01]?\d|2[0-3])[.:][0-5]\d$/.test(value.trim());
}

/** Normalises `HH.MM` / `HHMM` / `H:MM` to `HH:MM`. */
export function toHHMM(value: string): string {
  const v = value.trim();
  const digits = v.replace(/[^\d]/g, "");
  if (!v.includes(":") && !v.includes(".") && digits.length === 4) {
    return `${digits.slice(0, 2)}:${digits.slice(2)}`;
  }
  if (!v.includes(":") && !v.includes(".") && digits.length === 3) {
    return `0${digits[0]}:${digits.slice(1)}`;
  }
  const [h, m] = v.replace(".", ":").split(":");
  if (h === undefined || m === undefined) return v;
  return `${h.padStart(2, "0")}:${m.padStart(2, "0").slice(0, 2)}`;
}

/** Live normalisation as the user types (`0700` -> `07:00`). */
export function normalizeTimeInput(value: string): string {
  const digits = value.replace(/[^\d]/g, "");
  if (digits.length === 4) return `${digits.slice(0, 2)}:${digits.slice(2)}`;
  if (digits.length === 3) return `0${digits[0]}:${digits.slice(1)}`;
  return value;
}

/** Formats minutes as `Xh Ym` for dashboard displays. */
export function minutesToHours(minutes: number): string {
  if (!Number.isFinite(minutes)) return "-";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h ${m}m`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}
