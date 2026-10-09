import { ZodError } from "zod";
import { ensureBootstrapped } from "./bootstrap";
import { AppError, readJsonBody, zodIssuesToErrors, type Pagination } from "./http";
import { ERROR_MESSAGES } from "./constants";
import { isDuplicateError, isForeignKeyError } from "./db-errors";
import { checkRateLimit, clientIp } from "./rate-limit";

/**
 * Route handler wrapper.
 *
 * Responsibilities:
 *  - lazy bootstrap (migrate + seed) on first request
 *  - global / heavy rate limiting (429 with the legacy message)
 *  - error mapping to the correct envelope, per group
 *
 * `envelope: 'auth'` -> `{ status, message, errors? }`
 * `envelope: 'cs'`   -> `{ status, message }` (global handler) or `{ message, errors? }`
 */

export interface ApiContext {
  req: Request;
  searchParams: URLSearchParams;
  ip: string;
  method: string;
  path: string;
  /** Route segment params (e.g. `{ module, id }`). */
  params: Record<string, string>;
  /** Parsed JSON body (lazily read once). */
  body: () => Promise<unknown>;
}

export type ApiHandler = (ctx: ApiContext) => Promise<Response>;

export interface ApiOptions {
  envelope?: "auth" | "cs";
  heavy?: boolean;
}

interface RouteContext {
  params?: Promise<Record<string, string>> | Record<string, string>;
}

export function withApi(
  handler: ApiHandler,
  options: ApiOptions = {},
): (req: Request, routeContext?: RouteContext) => Promise<Response> {
  const { envelope = "auth", heavy = false } = options;

  return async (req: Request, routeContext?: RouteContext): Promise<Response> => {
    const ip = clientIp(req);
    const method = req.method;
    const path = safePath(req);

    try {
      await ensureBootstrapped();

      const limit = checkRateLimit(ip, heavy);
      if (!limit.allowed) {
        return rateLimitedResponse(envelope, limit.retryAfterSeconds);
      }

      let bodyPromise: Promise<unknown> | null = null;
      const rawParams = routeContext?.params;
      const params = rawParams ? await rawParams : {};
      const ctx: ApiContext = {
        req,
        searchParams: new URL(req.url).searchParams,
        ip,
        method,
        path,
        params,
        body: () => {
          if (!bodyPromise) bodyPromise = readJsonBody(req);
          return bodyPromise;
        },
      };

      return await handler(ctx);
    } catch (err) {
      const mapped = mapError(err, envelope);
      // Emit the mapped body verbatim — for CS controllers that is
      // `{ message, errors? }` (no `status` key), matching the legacy contract.
      return envelope === "cs" ? emitCsError(mapped) : emitAuthError(mapped);
    }
  };
}

function safePath(req: Request): string {
  try {
    const url = new URL(req.url);
    return url.pathname + (url.search || "");
  } catch {
    return req.url;
  }
}

function rateLimitedResponse(envelope: "auth" | "cs", retryAfter: number): Response {
  const message = "Too many requests, please try again later";
  const body = envelope === "auth" ? { status: 429, message } : { status: 429, message };
  return new Response(JSON.stringify(body), {
    status: 429,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "retry-after": String(retryAfter),
    },
  });
}

interface MappedError {
  status: number;
  body: { status: number; message: string; errors?: unknown } & Record<string, unknown>;
  persistError: boolean;
}

function mapError(err: unknown, envelope: "auth" | "cs"): MappedError {
  // Zod validation. CS controllers emit `[{ field, message }]`; auth uses the
  // flattened `{ fieldErrors, formErrors }` shape.
  if (err instanceof ZodError) {
    const errors =
      envelope === "cs" ? zodIssuesToErrors(err.issues) : err.flatten();
    return {
      status: 400,
      body: { status: 400, message: "Validation failed", errors },
      persistError: false,
    };
  }

  if (err instanceof AppError) {
    return {
      status: err.status,
      body: { status: err.status, message: err.message, ...(err.errors ? { errors: err.errors } : {}) },
      persistError: err.status >= 500,
    };
  }

  if (isDuplicateError(err)) {
    return {
      status: 409,
      body: { status: 409, message: ERROR_MESSAGES.DUP_ENTRY },
      persistError: false,
    };
  }
  if (isForeignKeyError(err)) {
    return {
      status: 409,
      body: { status: 409, message: ERROR_MESSAGES.FK },
      persistError: false,
    };
  }

  return {
    status: 500,
    body: { status: 500, message: ERROR_MESSAGES.INTERNAL },
    persistError: true,
  };
}

/** Builds a JSON Response with the given status. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

/**
 * Auth error envelope: `{ status, message, errors? }`.
 * `status` is guaranteed by `mapError`, so we can emit the body as-is.
 */
function emitAuthError(mapped: MappedError): Response {
  const body: Record<string, unknown> = { status: mapped.status, message: mapped.body.message };
  if (mapped.body.errors !== undefined) body.errors = mapped.body.errors;
  return jsonResponse(body, mapped.status);
}

/**
 * CS controller error envelope: `{ message, errors? }` — deliberately FLAT,
 * with no `status` key (the legacy clients branch on the HTTP status instead).
 */
function emitCsError(mapped: MappedError): Response {
  const body: Record<string, unknown> = { message: mapped.body.message };
  if (mapped.body.errors !== undefined) body.errors = mapped.body.errors;
  return jsonResponse(body, mapped.status);
}

export function paginationOf(page: number, pageSize: number, total: number): Pagination {
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
