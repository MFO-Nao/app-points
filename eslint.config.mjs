import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Layering: only the data layer (src/data) may talk to Supabase.
  {
    files: ["**/*.{js,jsx,ts,tsx,mjs,cjs}"],
    ignores: ["src/data/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@supabase/*", "@supabase/**"],
              message: "Supabase may only be imported from src/data (use a repository instead).",
            },
          ],
        },
      ],
    },
  },
  // Zod is configured once for the Content Security Policy (no eval): schemas import it from there.
  {
    files: ["src/data/**/*.{ts,tsx}"],
    ignores: ["src/data/zod.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "zod",
              message: 'Import z from "./zod": it is configured without eval for the CSP.',
            },
          ],
        },
      ],
    },
  },
  // The domain layer stays pure: no React, no Next.js, no data layer.
  {
    files: ["src/domain/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@supabase/*", "@supabase/**"],
              message: "Supabase may only be imported from src/data.",
            },
            {
              group: [
                "react",
                "react-dom",
                "react/*",
                "next",
                "next/*",
                "@/data",
                "@/data/*",
                "**/data",
                "**/data/*",
              ],
              message: "src/domain must stay pure: no React, Next.js or data layer imports.",
            },
          ],
        },
      ],
    },
  },
  // Must stay last: turns off rules that conflict with Prettier.
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "test-results/**",
    "playwright-report/**",
    "next-env.d.ts",
    "docs/reference/**",
  ]),
]);

export default eslintConfig;
