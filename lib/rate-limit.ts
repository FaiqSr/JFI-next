import { getEnv } from "./env";

/**
 * In-memory fixed-window rate limiter (per IP), replacing `express-rate-limit`.
 *
 * Two limiters coexist, matching the legacy services:
 *  - global: RATE_LIMIT_MAX (default 300) per window
 *  - heavy:  RATE_LIMIT_HEAVY_MAX (default 30) per window
 *
 * NOTE: in-memory state is per-process. Behind multiple instances this degrades
 * to per-instance limiting — acceptable for the single-process deployment plan.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const globalBuckets = new Map<string, Bucket>();
const heavyBuckets = new Map<string, Bucket>();

function consume(map: Map<string, Bucket>, key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = map.get(key);
  if (!bucket || bucket.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= max) return false;
  bucket.count += 1;
  return true;
}

/** Periodically drop expired buckets so the maps don't grow unbounded. */
function sweep(map: Map<string, Bucket>, now: number): void {
  if (map.size < 5_000) return;
  for (const [key, bucket] of map) {
    if (bucket.resetAt <= now) map.delete(key);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkRateLimit(ip: string, heavy: boolean): RateLimitResult {
  const env = getEnv();
  if (env.RATE_LIMIT_DISABLED) return { allowed: true, retryAfterSeconds: 0 };

  const now = Date.now();
  const max = heavy ? env.RATE_LIMIT_HEAVY_MAX : env.RATE_LIMIT_MAX;
  const map = heavy ? heavyBuckets : globalBuckets;

  sweep(map, now);
  const key = heavy ? `h:${ip}` : `g:${ip}`;
  const allowed = consume(map, key, max, env.RATE_LIMIT_WINDOW_MS);

  const bucket = map.get(key);
  const retryAfterSeconds = bucket ? Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) : 0;
  return { allowed, retryAfterSeconds };
}

/** Extracts the client IP, honouring the configured number of trusted proxy hops. */
export function clientIp(req: Request): string {
  const env = getEnv();
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded && env.TRUST_PROXY !== "false") {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    const hops = Math.max(1, env.TRUST_PROXY_HOPS);
    // Take the right-most non-trusted hop.
    const index = Math.max(0, parts.length - hops);
    if (parts[index]) return parts[index];
  }
  return req.headers.get("x-real-ip") ?? "127.0.0.1";
}
