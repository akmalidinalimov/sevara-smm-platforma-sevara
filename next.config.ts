import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // F54: video yuklash (proxy bo'lsa ham katta fayl kesilmasin)
  experimental: { proxyClientMaxBodySize: "600mb" },
  // Agent runner, Playwright render va SQLite faqat serverda, bundlega kirmaydi
  serverExternalPackages: ["playwright", "sharp", "onnxruntime-node", "better-sqlite3", "@prisma/adapter-better-sqlite3", "pptxgenjs"],
};

export default nextConfig;
