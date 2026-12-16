import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Pacotes com binário/Node puro: não passam pelo bundler.
  serverExternalPackages: ["@sparticuz/chromium", "playwright-core"],
  // O Chromium serverless fica em arquivos .br, e o playwright-core carrega
  // arquivos (browsers.json etc.) de forma dinâmica: o rastreador não detecta.
  outputFileTracingIncludes: {
    "/api/**": ["./node_modules/@sparticuz/chromium/bin/**", "./node_modules/playwright-core/**"],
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
