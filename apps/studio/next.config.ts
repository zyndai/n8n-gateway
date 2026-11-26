import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // One self-contained server for the Docker image (`node apps/studio/server.js`).
  output: 'standalone',
  // This is an npm workspace: trace files from the repo root so the standalone output finds hoisted packages.
  outputFileTracingRoot: path.join(import.meta.dirname, '../../'),
  poweredByHeader: false,
  // Pages are rendered on the server on every request. Keep a visited page in the browser for 30 seconds, so going
  // back to the list, or forward to an agent just opened, shows at once. Actions update the browser's data
  // cache (lib/queries.ts) instead of rebuilding the page.
  experimental: { staleTimes: { dynamic: 30 } },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        source: '/:voice(home|chat)/:path*',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' }],
      },
    ];
  },
};

export default nextConfig;
