import { prisma } from "./prisma";
import { getEnv } from "./env";
import { logger } from "./logger";
import type { Prisma } from "@prisma/client";

/** Fire-and-forget helper (logging must never break the request path). */
function fireAndForget(promise: Promise<unknown>): void {
  promise.catch(() => {
    /* intentionally swallowed */
  });
}

/**
 * `redact()` returns `unknown`/`{}` which is not directly assignable to Prisma's
 * JSON input; this narrows it without changing the runtime value.
 */
function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  return value === null || value === undefined ? undefined : (value as Prisma.InputJsonValue);
}

/**
 * Log persistence (fire-and-forget), matching csServices `LogService`.
 * Bodies are only stored when API_LOG_BODIES=true, with sensitive fields redacted.
 * Bulk endpoints are always excluded.
 */

const SENSITIVE_KEYS = [
  "password",
  "token",
  "accesstoken",
  "refreshtoken",
  "authorization",
  "secret",
  "apikey",
  "api_key",
];

const BULK_EXCLUDED = ["all-data", "lhp/export"];

function redact(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.includes(key.toLowerCase())) out[key] = "[REDACTED]";
      else out[key] = redact(val);
    }
    return out;
  }
  return value;
}

export interface ApiLogInput {
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  ip: string | null;
  requestBody?: unknown;
  responseBody?: unknown;
}

export function createApiLog(input: ApiLogInput): void {
  const env = getEnv();
  if (env.DISABLE_REQUEST_LOG) return;

  const isBulk = BULK_EXCLUDED.some((fragment) => input.path.includes(fragment));
  const withBodies = env.API_LOG_BODIES && !isBulk;

  fireAndForget(
    prisma.tblApiLog.create({
      data: {
        method: input.method,
        path: input.path.slice(0, 512),
        statusCode: input.statusCode,
        durationMs: input.durationMs,
        ip: input.ip ? input.ip.slice(0, 64) : null,
        // Prisma's Json column takes the value directly (no JSON.stringify).
        requestBody: withBodies ? toJson(redact(input.requestBody) ?? null) : undefined,
        responseBody: withBodies ? toJson(redact(input.responseBody) ?? null) : undefined,
      },
    }),
  );
}

export interface ErrorLogInput {
  message: string;
  stack?: string | null;
  code?: string | null;
  route?: string | null;
  method?: string | null;
  requestBody?: unknown;
}

export function createErrorLog(input: ErrorLogInput): void {
  const env = getEnv();
  if (env.DISABLE_REQUEST_LOG) return;

  fireAndForget(
    prisma.tblErrorLog.create({
      data: {
        message: input.message,
        stack: input.stack ?? null,
        code: input.code ?? null,
        route: input.route ?? null,
        method: input.method ?? null,
        requestBody: input.requestBody ? toJson(redact(input.requestBody)) : undefined,
      },
    }),
  );
  logger.error(input.message);
}

export interface AuditLogInput {
  tableName: string;
  action: "INSERT" | "UPDATE" | "DELETE";
  recordId: number | null;
  oldData?: unknown;
  newData?: unknown;
  actor?: string | null;
}

export function createAuditLog(input: AuditLogInput): void {
  if (getEnv().DISABLE_REQUEST_LOG) return;
  fireAndForget(
    prisma.tblAuditLog.create({
      data: {
        tableName: input.tableName,
        action: input.action,
        recordId: input.recordId,
        oldData: input.oldData === undefined ? undefined : toJson(redact(input.oldData)),
        newData: input.newData === undefined ? undefined : toJson(redact(input.newData)),
        actor: input.actor ?? null,
      },
    }),
  );
}
