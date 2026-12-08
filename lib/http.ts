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

export function authOk<T>(data: T, status = 200, message?: string, pagination?: Pagination): Response {
  const body: Record<string, unknown> = { status, data };
  if (message !== undefined) body.message = message;
  if (pagination !== undefined) body.pagination = pagination;
  return json(body, status);
}

export function authError(message: string, status: number, errors?: unknown): Response {
  const body: Record<string, unknown> = { status, message };
  if (errors !== undefined) body.errors = errors;
  return json(body, status);
}

export function csOk(body: unknown, status = 200): Response {
  return json(body, status);
}

export function csError(message: string, status: number, errors?: unknown): Response {
  const body: Record<string, unknown> = { message };
  if (errors !== undefined) body.errors = errors;
  return json(body, status);
}

export function errorHandlerResponse(message: string, status: number): Response {
  return json({ status, message }, status);
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export async function readJsonBody(req: Request): Promise<unknown> {
  const text = await req.text();
  if (!text || text.trim() === "") return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError("Invalid JSON body", 400);
  }
}

export function flattenZodError(error: { flatten: () => unknown }): unknown {
  return error.flatten();
}

export function zodIssuesToErrors(issues: { path: (string | number | symbol)[]; message: string }[]): {
  field: string;
  message: string;
}[] {
  return issues.map((i) => ({ field: String(i.path[0] ?? ""), message: i.message }));
}
