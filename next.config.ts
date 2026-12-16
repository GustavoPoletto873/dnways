import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Pacotes com binário/Node puro: não passam pelo bundler.
  serverExternalPackages: ["@sparticuz/chromium", "playwright-core"],
  // O Chromium serverless fica em arquivos .br que o rastreador não detecta.
  outputFileTracingIncludes: {
    "/api/**": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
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
