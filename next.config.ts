import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg"],
  devIndicators: false,
  agentRules: false,
};

export default nextConfig;
