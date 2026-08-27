import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the Next development badge out of the citizen-facing demo surface.
  // Runtime errors remain available in the browser console and terminal.
  devIndicators: false,
};

export default nextConfig;
