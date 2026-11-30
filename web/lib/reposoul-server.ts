/**
 * Server-side helper that loads REPOSOUL services from compiled dist/.
 *
 * Uses Node.js createRequire() for CommonJS compatibility with Next.js server runtime.
 * Only import from Node.js API routes (`export const runtime = 'nodejs'`).
 */

import fs from 'fs';
import { createRequire } from 'module';
import path from 'path';

// Webpack strips static `createRequire` from `'module'` into `void 0` when bundling
// server routes with `--webpack`. `__non_webpack_require__` gives direct access to
// Node's native `require` in Webpack builds while falling back cleanly in Turbopack.
declare const __non_webpack_require__: NodeRequire | undefined;

let cachedDistDir: string | null = null;

export function resolveDistDir(): string {
  if (cachedDistDir && fs.existsSync(cachedDistDir)) {
    return cachedDistDir;
  }
  const candidates = [
    path.resolve(process.cwd(), '..', 'dist'),
    path.resolve(process.cwd(), 'dist'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) {
      cachedDistDir = dir;
      return dir;
    }
  }
  throw new Error(
    `Compiled REPOSOUL services (dist/) not found. Searched: ${candidates.join(', ')}. Run "npm run build" at the repository root first.`,
  );
}

export function getDistRequire(): NodeRequire {
  const distDir = resolveDistDir();
  const anchor = path.join(distDir, '__placeholder__.js');
  if (typeof __non_webpack_require__ === 'function') {
    const nodeModule = __non_webpack_require__('module') as typeof import('module');
    return nodeModule.createRequire(anchor);
  }
  return createRequire(anchor);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getDistModule<T = any>(relativePath: string): T {
  const req = getDistRequire();
  return req(relativePath) as T;
}

export function buildGitHubAuth(token: string) {
  if (!token) return {};
  if (token.startsWith('gho_') || token.length > 100) {
    return { oauthToken: token, tokenType: 'oauth' as const };
  }
  return { token, tokenType: 'pat' as const };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getGitHubService(token: string): any {
  const { GitHubService } = getDistModule('./services/github');
  return new GitHubService(buildGitHubAuth(token));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getReposoulHunter(token: string): any {
  const { ReposoulHunter } = getDistModule('./reposoul');
  return new ReposoulHunter(buildGitHubAuth(token));
}
