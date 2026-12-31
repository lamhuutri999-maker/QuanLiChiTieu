import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // App hoan toan dynamic (auth + realtime) -> tat Cache Components
  cacheComponents: false,
  partialPrefetching: false,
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
