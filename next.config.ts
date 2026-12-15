import type { NextConfig } from "next";
import { securityHeaders } from "./src/config/security";

const nextConfig: NextConfig = {
  // Every route, the icons and the manifest included (see docs/adr/0020-security-headers.md).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders(
          process.env.NEXT_PUBLIC_SUPABASE_URL,
          process.env.NODE_ENV === "development",
        ),
      },
    ];
  },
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
