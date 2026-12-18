import type { NextConfig } from 'next';

/**
 * Rewrites /api/* ke NestJS agar semua request browser same-origin
 * (cookie httpOnly access/refresh token bekerja tanpa CORS credentials).
 */
const apiOrigin = process.env.API_ORIGIN ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${apiOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
