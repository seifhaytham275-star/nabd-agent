import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  serverExternalPackages: ["@libsql/client"],
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "1mb" } }
};
export default nextConfig;