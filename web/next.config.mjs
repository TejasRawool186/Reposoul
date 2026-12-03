import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot  = path.resolve(__dirname, '..');

/**
 * Walk runtime `dependencies` (never `devDependencies` or `@types/*`) for packages
 * loaded dynamically at runtime (`../dist/**` and `@modelcontextprotocol/sdk`)
 * so Vercel's `@vercel/nft` packages them into `/var/task/`.
 */
function collectProdDepGlobs(nmDir, relPrefix, seeds) {
  const seen  = new Set();
  const queue = [...seeds];

  while (queue.length > 0) {
    const pkg = queue.shift();
    if (!pkg || seen.has(pkg) || pkg.startsWith('@types/') || pkg === 'undici-types') continue;
    const pkgJson = path.join(nmDir, pkg, 'package.json');
    if (!fs.existsSync(pkgJson)) continue;
    seen.add(pkg);
    try {
      const meta = JSON.parse(fs.readFileSync(pkgJson, 'utf8'));
      for (const dep of Object.keys(meta.dependencies || {})) {
        if (!seen.has(dep)) queue.push(dep);
      }
    } catch {
      // ignore malformed package.json
    }
  }

  return Array.from(seen).map((pkg) => `${relPrefix}/${pkg}/**/*`);
}

const rootDistDepGlobs = collectProdDepGlobs(
  path.join(repoRoot, 'node_modules'),
  '../node_modules',
  ['axios', 'dotenv', 'groq-sdk', 'uuid', 'zod', 'semver'],
);

const webMcpDepGlobs = collectProdDepGlobs(
  path.join(__dirname, 'node_modules'),
  './node_modules',
  ['@modelcontextprotocol/sdk', 'zod'],
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep Node/local-agent packages strictly server-side — never bundled to browser
  serverExternalPackages: [
    'axios',
    'dotenv',
    'simple-git',
    'chokidar',
    'groq-sdk',
    '@modelcontextprotocol/sdk',
  ],

  // Trace compiled ../dist, ../data, and dynamic runtime deps when deploying web/ on Vercel
  outputFileTracingRoot: repoRoot,
  outputFileTracingIncludes: {
    '/api/**': [
      '../dist/**/*',
      '../data/**/*',
      ...rootDistDepGlobs,
    ],
    '/api/mcp': webMcpDepGlobs,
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
