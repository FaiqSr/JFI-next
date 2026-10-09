import { signAccessToken } from "@/lib/auth/jwt";
import { ADMIN_ROLE_NAME, type ModuleCode } from "@/lib/constants";

/**
 * Test identity helpers.
 *
 * Tokens are minted with the *real* `signAccessToken`, so `authenticate()` in the
 * route under test runs its real verification path — only the DB is mocked.
 */

export interface TestUser {
  id: number;
  username: string;
  role_id: number;
  role_name: string;
  permissions: string[];
}

const DEFAULT_PERMISSIONS: string[] = [];

/** Builds a token-bearing user object (without signing). */
export function makeUser(overrides: Partial<TestUser> = {}): TestUser {
  return {
    id: 1,
    username: "tester",
    role_id: 2,
    role_name: "FOREMAN",
    permissions: [...DEFAULT_PERMISSIONS],
    ...overrides,
  };
}

/** Admin: bypasses every permission / area check (`role_name === ADMIN`). */
export function makeAdmin(overrides: Partial<TestUser> = {}): TestUser {
  return makeUser({
    id: 99,
    username: "admin",
    role_id: 1,
    role_name: ADMIN_ROLE_NAME,
    permissions: ["*"],
    ...overrides,
  });
}

/** Signs a real access token for the given user. */
export function tokenFor(user: TestUser): string {
  return signAccessToken({
    id: user.id,
    username: user.username,
    role_id: user.role_id,
    role_name: user.role_name,
    permissions: user.permissions,
  });
}

/** Convenience: `Authorization: Bearer <token>` header object. */
export function authHeader(user: TestUser): Record<string, string> {
  return { authorization: `Bearer ${tokenFor(user)}` };
}

/** A user holding a single full-area rule set, e.g. `production:se:update`. */
export function areaUser(code: ModuleCode, actions: string[], overrides: Partial<TestUser> = {}): TestUser {
  const slug = SLUG_BY_CODE[code];
  return makeUser({
    permissions: actions.map((a) => `production:${slug}:${a}`),
    ...overrides,
  });
}

const SLUG_BY_CODE: Record<ModuleCode, string> = {
  RING_1: "ring-1",
  RING_2: "ring-2",
  RING_3: "ring-3",
  DJG: "djg",
  SE: "se",
  GNM: "gnm",
};
