import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // Start OAuth on the same origin that receives the callback and state cookie.
    // Never redirect the device API or existing OAuth callbacks with credentials.
    return ["/studio/login", "/api/auth/github"].map((source) => ({
      source,
      has: [{ type: "host" as const, value: "xulin-academic-portfolio\\.vercel\\.app" }],
      destination: "https://xulinfu.work" + source,
      permanent: false,
    }));
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
  devIndicators: false,
  reactStrictMode: true,
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
