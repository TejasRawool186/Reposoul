import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep Node/local-agent packages strictly server-side — never bundled to browser
  serverExternalPackages: ['axios', 'dotenv', 'simple-git', 'chokidar', 'groq-sdk'],

  // Trace compiled ../dist and ../data artifacts when deploying web/ on Vercel
  outputFileTracingRoot: repoRoot,
  outputFileTracingIncludes: {
    '/api/**': ['../dist/**/*', '../data/**/*'],
  },

  // Turbopack absolute workspace root
  turbopack: {
    root: __dirname,
  },

  // Security headers applied to every response
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
      // API routes: prevent caching of sensitive responses
      {
        source: '/api/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
