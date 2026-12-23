import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@node-rs/argon2", "pdf-parse", "bullmq", "ioredis"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
