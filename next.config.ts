import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pebble is a fully static site: every tool runs in the browser.
  output: "export",
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
