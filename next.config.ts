import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  redirects() {
    return [{ source: "/check", destination: "/spots", permanent: true }];
  },
};

export default nextConfig;
