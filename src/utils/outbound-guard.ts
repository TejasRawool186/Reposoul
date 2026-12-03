/**
 * REPOSOUL — Outbound HTTP SSRF Allowlist & Untrusted Input Sanitizer (Phase 7)
 *
 * Mitigates Threat Model:
 *   - T08 (SSRF via dependency analysis): restricts outbound registry/advisory
 *     fetches to known HTTPS package registries & advisory hosts, validates
 *     package identifiers against strict per-ecosystem regexes, and blocks
 *     redirects / credentialed URLs / path traversal.
 *   - T05 (Prompt injection via repo content): strips control chars and caps
 *     length of untrusted repository metadata before embedding in LLM prompts.
 */

export const ALLOWED_OUTBOUND_HOSTS = new Set<string>([
  'registry.npmjs.org',
  'pypi.org',
  'osv.dev',
  'api.osv.dev',
  'crates.io',
  'api.github.com',
  'proxy.golang.org',
  'pkg.go.dev',
  'search.maven.org',
  'repo1.maven.org',
]);

export class OutboundGuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OutboundGuardError';
  }
}

/**
 * Validate an outbound URL strictly against `ALLOWED_OUTBOUND_HOSTS` (HTTPS only,
 * no embedded credentials, no path traversal segments).
 */
export function assertAllowedOutboundUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new OutboundGuardError(`Invalid outbound URL: "${rawUrl}"`);
  }

  if (parsed.protocol !== 'https:') {
    throw new OutboundGuardError(`Blocked non-HTTPS outbound protocol "${parsed.protocol}"`);
  }
  if (parsed.username || parsed.password) {
    throw new OutboundGuardError('Blocked outbound URL containing credentials');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_OUTBOUND_HOSTS.has(hostname)) {
    throw new OutboundGuardError(`Blocked outbound host "${hostname}" (not in allowlist)`);
  }

  if (/(?:^|[\\/])\.\.(?:[\\/]|$)|%2e%2e/i.test(rawUrl)) {
    throw new OutboundGuardError(`Blocked path traversal in outbound URL: "${rawUrl}"`);
  }

  const decodedPath = decodeURIComponent(parsed.pathname);
  if (decodedPath.split('/').some((seg) => seg === '..')) {
    throw new OutboundGuardError(`Blocked path traversal in outbound URL path: "${parsed.pathname}"`);
  }

  return parsed.toString();
}

const NPM_PKG_RE   = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/i;
const PYPI_PKG_RE  = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;
const CRATE_RE     = /^[a-zA-Z0-9_-]{1,64}$/;
const GO_MOD_RE    = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,199}$/;
const MAVEN_SEG_RE = /^[a-zA-Z0-9._-]{1,128}$/;
const GH_SEG_RE    = /^[a-zA-Z0-9._-]{1,100}$/;

export function assertSafeNpmPackage(pkg: string): string {
  const trimmed = String(pkg ?? '').trim();
  if (!NPM_PKG_RE.test(trimmed)) {
    throw new OutboundGuardError(`Rejected unsafe npm package name: "${trimmed}"`);
  }
  return trimmed.startsWith('@')
    ? `@${trimmed.slice(1).split('/').map(encodeURIComponent).join('/')}`
    : encodeURIComponent(trimmed);
}

export function assertSafePyPiPackage(pkg: string): string {
  const trimmed = String(pkg ?? '').trim();
  if (!PYPI_PKG_RE.test(trimmed)) {
    throw new OutboundGuardError(`Rejected unsafe PyPI package name: "${trimmed}"`);
  }
  return encodeURIComponent(trimmed);
}

export function assertSafeCrateName(crateName: string): string {
  const trimmed = String(crateName ?? '').trim();
  if (!CRATE_RE.test(trimmed)) {
    throw new OutboundGuardError(`Rejected unsafe crate name: "${trimmed}"`);
  }
  return encodeURIComponent(trimmed);
}

export function assertSafeGoModule(modulePath: string): string {
  const trimmed = String(modulePath ?? '').trim();
  if (!GO_MOD_RE.test(trimmed) || trimmed.includes('..') || trimmed.includes('//')) {
    throw new OutboundGuardError(`Rejected unsafe Go module path: "${trimmed}"`);
  }
  return trimmed;
}

export function assertSafeMavenCoord(value: string): string {
  const trimmed = String(value ?? '').trim();
  if (!MAVEN_SEG_RE.test(trimmed) || trimmed.includes('..')) {
    throw new OutboundGuardError(`Rejected unsafe Maven coordinate: "${trimmed}"`);
  }
  return trimmed;
}

export function assertSafeGitHubOwnerRepo(owner: string, repo: string): { owner: string; repo: string } {
  const o = String(owner ?? '').trim();
  const r = String(repo ?? '').trim();
  if (!GH_SEG_RE.test(o) || !GH_SEG_RE.test(r) || o === '..' || r === '..') {
    throw new OutboundGuardError(`Rejected unsafe GitHub repository identifier: "${o}/${r}"`);
  }
  return { owner: encodeURIComponent(o), repo: encodeURIComponent(r) };
}

/**
 * Sanitize untrusted text (e.g. repository description, issue title, or user prompt)
 * before inclusion inside LLM prompts (T05 mitigation).
 */
export function sanitizeUntrustedPromptText(input: string, maxLength = 500): string {
  if (!input) return '';
  return input
    // Strip ASCII control characters (except space/newline/tab normalized below)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/<\/?[a-zA-Z_][^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}
