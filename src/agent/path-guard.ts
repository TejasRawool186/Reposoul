import fs from 'fs';
import os from 'os';
import path from 'path';

export class PathAllowlistError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PathAllowlistError';
  }
}

/**
 * Resolve a path by canonicalizing symlinks on the deepest existing ancestor
 * directory and appending any remaining non-existent segments.
 * Prevents symlink-based escapes outside the workspace allowlist even when the
 * leaf workspace directory has not been created yet.
 */
export function resolveCanonicalPath(targetPath: string): string {
  const abs = path.resolve(targetPath);

  if (fs.existsSync(abs)) {
    return fs.realpathSync(abs);
  }

  const missingSegments: string[] = [];
  let cursor = abs;

  while (!fs.existsSync(cursor)) {
    const parent = path.dirname(cursor);
    if (parent === cursor) break; // reached filesystem root
    missingSegments.unshift(path.basename(cursor));
    cursor = parent;
  }

  const canonicalBase = fs.existsSync(cursor) ? fs.realpathSync(cursor) : cursor;
  return path.join(canonicalBase, ...missingSegments);
}

/**
 * Parse `WORKSPACE_DIR_ALLOWLIST` (comma-separated, or `REPOSOUL_WORKSPACE_DIR`),
 * defaulting to `~/reposoul/workspaces`.
 */
export function getAllowedWorkspaceRoots(rawEnv?: string): string[] {
  const envVal = rawEnv ?? process.env.WORKSPACE_DIR_ALLOWLIST ?? process.env.REPOSOUL_WORKSPACE_DIR ?? '';
  const entries = envVal
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (entries.length === 0) {
    return [resolveCanonicalPath(path.join(os.homedir(), 'reposoul', 'workspaces'))];
  }

  return entries.map((entry) => {
    const expanded = entry.startsWith('~/') || entry === '~'
      ? path.join(os.homedir(), entry.slice(1))
      : entry;
    return resolveCanonicalPath(expanded);
  });
}

/**
 * Validate that `targetPath` resolves (after symlink canonicalization) strictly
 * inside one of the `allowedRoots`. Throws `PathAllowlistError` otherwise.
 */
export function assertPathInAllowlist(
  targetPath: string,
  allowedRoots: readonly string[] = getAllowedWorkspaceRoots(),
): string {
  if (!targetPath || typeof targetPath !== 'string') {
    throw new PathAllowlistError('Workspace path must be a non-empty string');
  }
  if (allowedRoots.length === 0) {
    throw new PathAllowlistError('WORKSPACE_DIR_ALLOWLIST is empty; refusing filesystem operation');
  }

  const canonicalTarget = resolveCanonicalPath(targetPath);
  const isWin = process.platform === 'win32';
  const norm  = (p: string) => (isWin ? p.toLowerCase() : p);

  for (const rawRoot of allowedRoots) {
    const canonicalRoot = resolveCanonicalPath(rawRoot);
    const rel = path.relative(norm(canonicalRoot), norm(canonicalTarget));
    const inside =
      rel === '' ||
      (!rel.startsWith('..') && !path.isAbsolute(rel));

    if (inside) {
      return canonicalTarget;
    }
  }

  throw new PathAllowlistError(
    `Access denied: "${targetPath}" (resolved: "${canonicalTarget}") is outside WORKSPACE_DIR_ALLOWLIST`,
  );
}

const REPO_SLUG_RE = /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/;

export function assertValidRepoSlug(repo: string): string {
  const trimmed = (repo ?? '').trim();
  if (!REPO_SLUG_RE.test(trimmed)) {
    throw new PathAllowlistError(`Invalid repository slug: "${repo}"`);
  }
  return trimmed;
}

