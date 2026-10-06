/**
 * HTTP envelope helpers.
 *
 * Two envelopes coexist (on purpose — do not unify):
 *  - Auth  (`/api/auth/*`)      -> `{ status, data, message? }`
 *  - CS    (`/api/cs/produksi/*`) -> FLAT (`{ data, pagination }`, `{ data }`, `{ message }`)
 *
 * Errors: auth `{ status, message, errors? }`; cs `{ message, errors? }` from
 * controllers, or `{ status, message }` from the global error handler.
 */

export class AppError extends Error {
  status: number;
  errors?: unknown;

  constructor(message: string, status = 500, errors?: unknown) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.errors = errors;
  }
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function buildPagination(page: number, pageSize: number, total: number): Pagination {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/** Auth success envelope. */
export function authOk<T>(data: T, status = 200, message?: string, pagination?: Pagination): Response {
  const body: Record<string, unknown> = { status, data };
  if (message !== undefined) body.message = message;
  if (pagination !== undefined) body.pagination = pagination;
  return json(body, status);
}

/** Auth error envelope. */
export function authError(message: string, status: number, errors?: unknown): Response {
  const body: Record<string, unknown> = { status, message };
  if (errors !== undefined) body.errors = errors;
  return json(body, status);
}

/** CS flat success envelope — caller supplies the exact flat shape. */
export function csOk(body: unknown, status = 200): Response {
  return json(body, status);
}

/** CS controller error: `{ message, errors? }` (no status key). */
export function csError(message: string, status: number, errors?: unknown): Response {
  const body: Record<string, unknown> = { message };
  if (errors !== undefined) body.errors = errors;
  return json(body, status);
}

/** Global error handler shape: `{ status, message }`. */
export function errorHandlerResponse(message: string, status: number): Response {
  return json({ status, message }, status);
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

/** Parses a JSON request body, returning `{}` for empty bodies and throwing 400 for malformed JSON. */
export async function readJsonBody(req: Request): Promise<unknown> {
  const text = await req.text();
  if (!text || text.trim() === "") return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError("Invalid JSON body", 400);
  }
}

/** Flattens a zod error into the legacy shape `{ fieldErrors, formErrors }`. */
export function flattenZodError(error: { flatten: () => unknown }): unknown {
  return error.flatten();
}

/** Maps a zod error into the CS controller shape: `[{ field, message }]`. */
export function zodIssuesToErrors(issues: { path: (string | number | symbol)[]; message: string }[]): {
  field: string;
  message: string;
}[] {
  return issues.map((i) => ({ field: String(i.path[0] ?? ""), message: i.message }));
}
