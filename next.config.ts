import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // lets a phone on the same Wi-Fi use the dev server (192.168.0.x)
  allowedDevOrigins: ["192.168.0.*"],
};

export default nextConfig;
