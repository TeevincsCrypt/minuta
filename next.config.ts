import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app area is fully dynamic (per-workspace data behind a session cookie), so we opt out of
  // Cache Components and keep classic dynamic rendering, which the Netlify Next.js runtime serves
  // through Netlify Functions.
  cacheComponents: false,
  poweredByHeader: false,
  serverExternalPackages: ["pg", "@neondatabase/serverless", "@netlify/database", "ws"],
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
