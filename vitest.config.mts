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
    include: ["src/**/*.test.{ts,tsx}", "supabase/tests/**/*.test.ts", "scripts/**/*.test.mjs"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: [
        "src/domain/**/*.{ts,tsx}",
        // The synchronisation of the children and the points, taken out of React (US-33).
        "src/features/**/*Store.ts",
        "src/features/sync/observable.ts",
      ],
      exclude: ["**/*.test.{ts,tsx}"],
      // The domain layer and the synchronisation must stay fully covered.
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
