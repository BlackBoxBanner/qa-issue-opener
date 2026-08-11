import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Keep prefetched dynamic shells/data briefly so back/forward and
    // rapid nav feel instant. loading.js enables the dynamic prefetch path.
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
};

export default nextConfig;
