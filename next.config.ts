import type { NextConfig } from "next";
import { sourceHash } from "./scripts/sourceHash.mjs";

const nextConfig: NextConfig = {
  output: "standalone",
  // Lets the deploy check tell from outside which source is live.
  generateBuildId: sourceHash,
  async headers() {
    return [
      {
        source: "/shapedoctor",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "require-corp",
          },
        ],
      },
      {
        source: "/shapedoctor/:path*",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "require-corp",
          },
        ],
      },
      {
        source: "/workers/:path*",
        headers: [
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "require-corp",
          },
        ],
      },
    ];
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      if (!config.resolve) {
        config.resolve = {};
      }
      config.resolve.fallback = {
        ...(config.resolve.fallback || {}),
        child_process: false,
        worker_threads: false,
        async_hooks: false,
        cluster: false,
        crypto: false,
        fs: false,
        os: false,
        perf_hooks: false,
        process: false,
      };
    }
    return config;
  },
};

export default nextConfig;
