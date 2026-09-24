import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["unpdf", "bcryptjs"],
  experimental: {
    // The preview proxy changes router headers, so the RSC hash never matches
    // and Next redirects the navigation as if the session cookie was absent.
    validateRSCRequestHeaders: false,
  },
};

export default nextConfig;
