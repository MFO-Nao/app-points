import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // supabase/tests: migrations and row level security, on Postgres running in Node (PGlite).
    include: ["src/**/*.test.{ts,tsx}", "supabase/tests/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/domain/**/*.{ts,tsx}"],
      exclude: ["src/domain/**/*.test.{ts,tsx}"],
      // The domain layer must stay fully covered.
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
