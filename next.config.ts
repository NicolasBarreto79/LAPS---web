import path from 'path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  outputFileTracingRoot: path.join(__dirname),
  allowedDevOrigins: ['192.168.0.22', 'localhost', '127.0.0.1'],
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
