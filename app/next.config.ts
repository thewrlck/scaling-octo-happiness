import type { NextConfig } from "next";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim() || "";
if (basePath && !/^\/[a-z0-9/_-]+$/.test(basePath)) {
  throw new Error("INVALID_BASE_PATH");
}

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  allowedDevOrigins: ["127.0.0.1"],
  images: {
    unoptimized: true,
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
