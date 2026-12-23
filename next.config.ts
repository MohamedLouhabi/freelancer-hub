import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Ensure Turbopack uses this project as the root, not a parent directory
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
