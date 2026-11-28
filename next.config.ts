import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The repository's AGENTS.md is team-owned; don't let `next dev` rewrite it.
  agentRules: false,
  // The dev badge sits on top of the mobile tab bar; keep previews unobstructed.
  devIndicators: false,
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
