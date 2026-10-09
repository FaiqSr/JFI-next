import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * Vitest configuration for API route unit tests.
 *
 * The tests call Next.js Route Handlers (`app/api/**\/route.ts`) directly with
 * synthetic `Request` objects, so no HTTP server is started. Database access is
 * cut at the boundary by mocking `@/lib/bootstrap` (auto-migration/seed) and the
 * per-domain service modules inside each test file.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  test: {
    environment: "node",
    globals: true,
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    // Legacy migration scripts are excluded from the app build; keep them out of tests too.
    exclude: ["node_modules/**", ".next/**", "scripts/legacy-mysql-migration/**"],
    // Route modules share in-memory singletons (Prisma client, rate limiter); isolate files.
    isolate: true,
    clearMocks: true,
    restoreMocks: true,
  },
});
