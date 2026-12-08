export const APP_TZ_OFFSET_MINUTES = 7 * 60;

export const APP_TZ_OFFSET = "+07:00";

function toDate(value: Date | string | number | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function jakartaDateOf(value: Date | string | null | undefined): string | null {
  const d = toDate(value);
  if (!d) return null;
  return new Date(d.getTime() + APP_TZ_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10);
}

export function toWireTimestamp(value: Date | string | null | undefined): string | null {
  const d = toDate(value);
  if (!d) return null;
  return new Date(d.getTime() + APP_TZ_OFFSET_MINUTES * 60_000).toISOString();
}

export function jakartaDayRange(
  from?: string,
  to?: string,
): { gte?: Date; lt?: Date } | undefined {
  if (!from && !to) return undefined;
  const range: { gte?: Date; lt?: Date } = {};
  if (from) range.gte = new Date(`${from}T00:00:00${APP_TZ_OFFSET}`);
  if (to) {
    const next = new Date(`${to}T00:00:00${APP_TZ_OFFSET}`);
    next.setUTCDate(next.getUTCDate() + 1);
    range.lt = next;
  }
  return range;
}
