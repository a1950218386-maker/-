import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Codex 内置预览使用 127.0.0.1 访问本地开发服务器。
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    serverActions: {
      bodySizeLimit: "50mb",
    },
    // /api/generate 是 Route Handler，Next.js 16 的 10MB 限制由此项控制。
    proxyClientMaxBodySize: "50mb",
  },
};

export default nextConfig;
