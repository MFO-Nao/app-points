import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // The idle dev badge sits in a bottom corner, over the full-width bottom button on an
  // iPhone-sized screen (and blocks taps in e2e tests). Errors still show in development.
  devIndicators: false,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
