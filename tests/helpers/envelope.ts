import { expect } from "vitest";
import { jsonOf } from "./request";

/**
 * Envelope assertions.
 *
 * Two envelopes coexist on purpose (see `lib/api-wrapper.ts` / `lib/http.ts`):
 *  - auth (`/api/auth/**`): `{ status, data, message?, pagination? }`
 *  - CS   (`/api/cs/**`):   FLAT `{ data, pagination }` / `{ data }` / `{ message }` (NO `status`)
 *
 * Errors follow the same split — auth errors carry `status`, CS errors do not.
 */

/** Asserts an auth success envelope and returns the body. */
export async function expectAuthOk<T = Record<string, unknown>>(
  res: Response,
  status = 200,
): Promise<{ status: number; data: T; message?: string; pagination?: unknown }> {
  expect(res.status).toBe(status);
  const body = await jsonOf<{ status: number; data: T; message?: string; pagination?: unknown }>(res);
  expect(body).toHaveProperty("status", status);
  expect(body).toHaveProperty("data");
  return body;
}

/** Asserts a CS flat success envelope (no `status` key) and returns the body. */
export async function expectCsOk<T = Record<string, unknown>>(
  res: Response,
  status = 200,
): Promise<T> {
  expect(res.status).toBe(status);
  const body = await jsonOf<T>(res);
  expect(body).not.toHaveProperty("status");
  return body;
}

/** Asserts a CS flat error — `{ message }` — and returns the body. */
export async function expectCsError(
  res: Response,
  status: number,
): Promise<{ message: string; errors?: unknown }> {
  expect(res.status).toBe(status);
  const body = await jsonOf<{ message: string; errors?: unknown }>(res);
  expect(body).not.toHaveProperty("status");
  expect(typeof body.message).toBe("string");
  expect(body.message.length).toBeGreaterThan(0);
  return body;
}

/** Asserts an auth error — `{ status, message }`. */
export async function expectAuthError(
  res: Response,
  status: number,
): Promise<{ status: number; message: string; errors?: unknown }> {
  expect(res.status).toBe(status);
  const body = await jsonOf<{ status: number; message: string; errors?: unknown }>(res);
  expect(body).toHaveProperty("status", status);
  expect(typeof body.message).toBe("string");
  return body;
}

/** Asserts a 401 regardless of group (auth body has `status`, CS does not). */
export async function expectUnauthorized(res: Response, group: "auth" | "cs"): Promise<void> {
  if (group === "auth") await expectAuthError(res, 401);
  else await expectCsError(res, 401);
}

/** Asserts a 403 regardless of group. */
export async function expectForbidden(res: Response, group: "auth" | "cs"): Promise<void> {
  if (group === "auth") await expectAuthError(res, 403);
  else await expectCsError(res, 403);
}
