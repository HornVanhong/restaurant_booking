import type { NextConfig } from "next";
import path from "node:path";

import { resolveApiOrigin } from "./src/lib/config";
import { securityHeaders } from "./src/lib/securityHeaders";

const nextConfig: NextConfig = {
  output: "standalone",
  // Pin the workspace root so a stray lockfile in a parent folder is never used.
  outputFileTracingRoot: path.join(__dirname),
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // NFR-011. API responses get theirs from Spring Security.
  async headers() {
    return [{ source: "/:path((?!api/).*)", headers: securityHeaders(process.env.NODE_ENV === "development") }];
  },
  // Same-origin API: the browser calls /api/v1/** and Next.js forwards it to Spring Boot.
  // Rewrites are resolved at build time, so API_ORIGIN must be set when running `next build`.
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${resolveApiOrigin()}/api/v1/:path*` }];
  },
};

export default nextConfig;
