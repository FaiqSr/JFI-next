/**
 * Request builders for invoking Route Handlers directly.
 *
 * Handlers are plain `(req, routeContext?) => Promise<Response>` functions, so a
 * unit test is just: build a `Request`, call the exported handler, inspect the
 * `Response`.
 */

export interface RequestInitLite {
  method?: string;
  /** JSON body (auto-serialised). Omit for GET/DELETE. */
  body?: unknown;
  /** Bearer token or full headers. */
  token?: string;
  headers?: Record<string, string>;
  /** Query string params; arrays are appended. */
  query?: Record<string, string | number | undefined>;
  /** Route segment params, e.g. `{ id: "5" }` or `{ module: "se" }`. */
  params?: Record<string, string>;
}

/** Builds a URL from a path + query object (skips `undefined`). */
export function buildUrl(path: string, query?: Record<string, string | number | undefined>): string {
  const url = new URL(path, "http://localhost:3000");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

/** Builds a `Request` for a route handler. */
export function makeRequest(path: string, init: RequestInitLite = {}): Request {
  const { method = "GET", body, token, headers = {}, query } = init;
  const finalHeaders: Record<string, string> = { ...headers };
  if (token) finalHeaders.authorization = `Bearer ${token}`;

  const hasBody = body !== undefined && method !== "GET" && method !== "HEAD";
  if (hasBody) finalHeaders["content-type"] ??= "application/json";

  return new Request(buildUrl(path, query), {
    method,
    headers: finalHeaders,
    body: hasBody ? JSON.stringify(body) : undefined,
  });
}

/** Route context wrapper (`params` may be sync or a promise — both are supported). */
export function routeContext(params?: Record<string, string>):
  | { params: Record<string, string> }
  | undefined {
  return params ? { params } : undefined;
}

/** Parses a Response body as JSON. */
export async function jsonOf<T = unknown>(res: Response): Promise<T> {
  return (await res.json()) as T;
}
