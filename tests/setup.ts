/**
 * Vitest global setup — runs before any test module is imported.
 *
 * Sets a dummy (never-connected) environment and neutralises the lazy DB
 * bootstrap so unit tests stay hermetic: no Postgres, no `prisma migrate`, no
 * seeding. Individual test files mock the domain service modules they exercise.
 */
import { vi } from "vitest";

// Dummy env — only needs to satisfy lib/env.ts zod validation. No connection is opened.
// NODE_ENV is read-only in the type domain; assign via the loose process.env record.
(process.env as Record<string, string>).NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/jfi_test";
process.env.JWT_ACCESS_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.ACCESS_TOKEN_EXPIRES_IN = "15m";
process.env.REFRESH_TOKEN_EXPIRES_IN = "7d";

// Rate limiter off so repeated calls in a suite never trip a 429.
process.env.RATE_LIMIT_DISABLED = "true";

// Never boot the DB: migrations + seeds are irrelevant to unit tests.
vi.mock("@/lib/bootstrap", () => ({
  ensureBootstrapped: vi.fn(async () => undefined),
}));
