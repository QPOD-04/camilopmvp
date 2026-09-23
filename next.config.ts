import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["unpdf", "bcryptjs"],
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default nextConfig;
