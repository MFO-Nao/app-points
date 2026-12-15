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
    // Each supabase/tests case starts a fresh Postgres in Node and replays every migration: with all
    // files in parallel under coverage, that setup can take longer than the default 10 s on a laptop.
    hookTimeout: 30_000,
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
