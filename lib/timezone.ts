/**
 * Application timezone helpers (Asia/Jakarta).
 *
 * The legacy MySQL app read `TIMESTAMP` columns in the server's Asia/Jakarta
 * session and rendered dates from that wall clock, so every `tanggal`/`date`
 * in reports is a **Jakarta calendar date**. Postgres stores true UTC instants
 * (`timestamptz`), so the Jakarta date/time must be derived explicitly here.
 *
 * Asia/Jakarta (WIB) is a fixed UTC+07:00 offset with no DST, so a constant
 * offset is exact and keeps the behaviour independent of the runtime TZ (local
 * dev runs in Jakarta, Vercel runs in UTC — both must produce the same date).
 */

/** Asia/Jakarta offset from UTC, in minutes (WIB = UTC+07:00, no DST). */
export const APP_TZ_OFFSET_MINUTES = 7 * 60;

/** ISO-8601 offset string for Asia/Jakarta, e.g. `+07:00`. */
export const APP_TZ_OFFSET = "+07:00";

function toDate(value: Date | string | number | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Jakarta calendar date (`YYYY-MM-DD`) for an instant.
 *
 * Accepts a `Date` or an ISO string (as returned on the wire) and returns the
 * date as seen in Asia/Jakarta.
 */
export function jakartaDateOf(value: Date | string | null | undefined): string | null {
  const d = toDate(value);
  if (!d) return null;
  return new Date(d.getTime() + APP_TZ_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10);
}

/**
 * Jakarta wall-clock ISO string (`...Z`) for an instant.
 *
 * The legacy wire contract exposed `createdAt`/`updatedAt` as the Jakarta wall
 * clock labelled as UTC (because MySQL `TIMESTAMP` was read in the Jakarta
 * session and treated as UTC). Serialising instants this way reproduces that
 * contract byte-for-byte, so every downstream consumer — `toISOString().slice(0,10)`,
 * the `^(YYYY-MM-DD)` regex in the tables, `new Date(...).toLocaleString()` —
 * keeps behaving exactly as before.
 */
export function toWireTimestamp(value: Date | string | null | undefined): string | null {
  const d = toDate(value);
  if (!d) return null;
  return new Date(d.getTime() + APP_TZ_OFFSET_MINUTES * 60_000).toISOString();
}

/**
 * Inclusive `[gte, lt)` instant range covering the given Jakarta calendar days.
 *
 * `from`/`to` are `YYYY-MM-DD` Jakarta dates; the returned bounds are the true
 * UTC instants at Jakarta midnight. This replaces the old `T00:00:00.000Z`
 * bounds, which were only correct because the stored values were Jakarta
 * wall-clock labelled as UTC.
 */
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
