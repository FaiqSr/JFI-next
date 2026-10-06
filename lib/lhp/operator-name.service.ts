import { allUserNames } from "../auth/auth.repo";
import { logger } from "../logger";

/**
 * @deprecated Superseded by the `operator_id -> users(id)` JOIN
 * (`USER_JOIN` / `resolveJoinedName` in `lib/db.ts`), which reads the live name
 * in the same query instead of loading a cached id->name map per request.
 *
 * Kept only for reference / external callers; no application path uses it now.
 * The legacy service called auth-backend's directory endpoint with a 60s cache.
 */

const CACHE_TTL_MS = 60_000;

interface CacheEntry {
  map: Map<number, string>;
  expiresAt: number;
}

let cache: CacheEntry | null = null;

export async function operatorNameMap(): Promise<Map<number, string>> {
  const now = Date.now();
  if (cache && cache.expiresAt > now) return cache.map;

  try {
    const rows = await allUserNames();
    const map = new Map<number, string>();
    for (const row of rows) map.set(Number(row.id), row.full_name);
    cache = { map, expiresAt: now + CACHE_TTL_MS };
    return map;
  } catch (err) {
    logger.warn("operatorNameMap: falling back to stored snapshots:", err);
    return cache?.map ?? new Map();
  }
}

/** Resolves a display name for an operator id, falling back to the snapshot. */
export function resolveOperatorName(
  map: Map<number, string>,
  operatorId: number | null,
  snapshot: string,
): string {
  if (operatorId !== null && operatorId !== undefined) {
    const current = map.get(Number(operatorId));
    if (current) return current;
  }
  return snapshot;
}

/** Rewrites `namaOperator` on a list of records using the cached map. */
export async function rewriteOperatorNames<T extends Record<string, unknown>>(
  rows: T[],
  key = "namaOperator",
  idKey = "operatorId",
): Promise<T[]> {
  const map = await operatorNameMap();
  return rows.map((row) => {
    const id = row[idKey];
    const snapshot = String(row[key] ?? "");
    return {
      ...row,
      [key]: resolveOperatorName(
        map,
        id === null || id === undefined ? null : Number(id),
        snapshot,
      ),
    };
  });
}
