import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  // Dev only: lets a phone on the LAN load the dev server (Next blocks other origins by default).
  allowedDevOrigins: ["192.168.0.58"],
};

export default nextConfig;
