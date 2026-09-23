import type { NextConfig } from "next";

const previewHosts = ["127.0.0.1", "127.0.0.1:43123", "localhost", "localhost:43123", "**.agent.cvm.dev", "**.cursorvm.com"]

const nextConfig: NextConfig = {
  serverExternalPackages: ["unpdf", "bcryptjs"],
  // The hosted preview forwards a different host than the browser origin.
  // Without this, Next.js rejects every server action and the form goes blank.
  allowedDevOrigins: previewHosts,
  experimental: {
    serverActions: {
      allowedOrigins: previewHosts,
    },
  },
};

export default nextConfig;
