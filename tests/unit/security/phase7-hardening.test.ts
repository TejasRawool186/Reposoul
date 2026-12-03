import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  assertAllowedOutboundUrl,
  assertSafeCrateName,
  assertSafeGitHubOwnerRepo,
  assertSafeGoModule,
  assertSafeMavenCoord,
  assertSafeNpmPackage,
  assertSafePyPiPackage,
  OutboundGuardError,
  sanitizeUntrustedPromptText,
} from '../../../src/utils/outbound-guard';
import { redactSecrets } from '../../../web/lib/logger';
import {
  checkRateLimit,
  checkRateLimitAsync,
  resetMemoryRateLimiterForTests,
} from '../../../web/lib/mcp/rate-limiter';

describe('Phase 7 — Security Hardening (T05, T08, T09, T12)', () => {
  beforeEach(() => {
    resetMemoryRateLimiterForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  // ─── T08 Outbound SSRF Guard ────────────────────────────────────────────────

  describe('T08 Outbound URL & package allowlist', () => {
    it('allows trusted HTTPS package registry and advisory URLs', () => {
      expect(assertAllowedOutboundUrl('https://registry.npmjs.org/lodash')).toBe(
        'https://registry.npmjs.org/lodash',
      );
      expect(assertAllowedOutboundUrl('https://pypi.org/pypi/requests/json')).toContain('pypi.org');
      expect(assertAllowedOutboundUrl('https://osv.dev/v1/query')).toContain('osv.dev');
      expect(assertAllowedOutboundUrl('https://crates.io/api/v1/crates/serde')).toContain('crates.io');
      expect(assertAllowedOutboundUrl('https://proxy.golang.org/golang.org/x/text/@latest')).toContain('proxy.golang.org');
      expect(assertAllowedOutboundUrl('https://repo1.maven.org/maven2/org/slf4j/maven-metadata.xml')).toContain('repo1.maven.org');
    });

    it('blocks non-HTTPS, metadata IPs, localhost, credentials, and path traversal', () => {
      expect(() => assertAllowedOutboundUrl('http://registry.npmjs.org/lodash')).toThrow(OutboundGuardError);
      expect(() => assertAllowedOutboundUrl('https://169.254.169.254/latest/meta-data')).toThrow(OutboundGuardError);
      expect(() => assertAllowedOutboundUrl('https://localhost:3000/api/secret')).toThrow(OutboundGuardError);
      expect(() => assertAllowedOutboundUrl('https://user:pass@registry.npmjs.org/lodash')).toThrow(OutboundGuardError);
      expect(() => assertAllowedOutboundUrl('https://registry.npmjs.org/foo/../../secret')).toThrow(OutboundGuardError);
      expect(() => assertAllowedOutboundUrl('not-a-url')).toThrow(OutboundGuardError);
    });

    it('rejects crafted package identifiers across npm, PyPI, Cargo, Go, Maven, and GitHub', () => {
      expect(assertSafeNpmPackage('@types/node')).toBe('@types/node');
      expect(() => assertSafeNpmPackage('../../etc/passwd')).toThrow(OutboundGuardError);
      expect(() => assertSafeNpmPackage('lodash?admin=1')).toThrow(OutboundGuardError);

      expect(assertSafePyPiPackage('fastapi')).toBe('fastapi');
      expect(() => assertSafePyPiPackage('pkg/../secret')).toThrow(OutboundGuardError);

      expect(assertSafeCrateName('serde_json')).toBe('serde_json');
      expect(() => assertSafeCrateName('crate/../../evil')).toThrow(OutboundGuardError);

      expect(assertSafeGoModule('github.com/gin-gonic/gin')).toBe('github.com/gin-gonic/gin');
      expect(() => assertSafeGoModule('github.com/../internal')).toThrow(OutboundGuardError);

      expect(assertSafeMavenCoord('org.springframework.boot')).toBe('org.springframework.boot');
      expect(() => assertSafeMavenCoord('org..evil')).toThrow(OutboundGuardError);

      expect(assertSafeGitHubOwnerRepo('octocat', 'hello-world')).toEqual({
        owner: 'octocat',
        repo:  'hello-world',
      });
      expect(() => assertSafeGitHubOwnerRepo('..', 'repo')).toThrow(OutboundGuardError);
    });
  });

  // ─── T05 Prompt Injection Sanitizer ─────────────────────────────────────────

  describe('T05 sanitizeUntrustedPromptText', () => {
    it('strips control chars, XML tags, normalizes whitespace, and enforces max length', () => {
      const dirty = 'find\x00 python <untrusted_query>cli</untrusted_query>   tools\nnow';
      expect(sanitizeUntrustedPromptText(dirty, 30)).toBe('find python cli tools now');
      expect(sanitizeUntrustedPromptText('a'.repeat(600), 500)).toHaveLength(500);
    });
  });

  // ─── T12 Log Secret Redaction ───────────────────────────────────────────────

  describe('T12 logger redactSecrets', () => {
    it('redacts Bearer, device, GitHub, Clerk, Supabase secret, and Groq tokens', () => {
      const raw = [
        'Bearer eyJhbGciOiJSUzI1NiJ9.abc.def',
        'rs_dev_secret123',
        'ghp_1234567890abcdef',
        'sk_live_abc123',
        'sb_secret_xyz987',
        'gsk_groqkey123',
      ].join(' ');
      const scrubbed = redactSecrets(raw);
      expect(scrubbed).not.toContain('eyJhbGci');
      expect(scrubbed).not.toContain('rs_dev_secret123');
      expect(scrubbed).not.toContain('ghp_1234567890abcdef');
      expect(scrubbed).not.toContain('sk_live_abc123');
      expect(scrubbed).not.toContain('sb_secret_xyz987');
      expect(scrubbed).not.toContain('gsk_groqkey123');
      expect(scrubbed).toContain('[REDACTED]');
    });
  });

  // ─── T09 / T13 Distributed + In-Memory Rate Limiter ─────────────────────────

  describe('T09/T13 rate-limiter', () => {
    it('enforces pairing per-IP sliding window limit cleanly in memory', () => {
      for (let i = 0; i < 15; i++) {
        expect(checkRateLimit('1.2.3.4', 'pair').allowed).toBe(true);
      }
      const blocked = checkRateLimit('1.2.3.4', 'pair');
      expect(blocked.allowed).toBe(false);
      expect(blocked.remaining).toBe(0);
      expect(blocked.retryAfter).toBeGreaterThan(0);
    });

    it('uses Upstash Redis REST pipeline when configured and falls back cleanly on error', async () => {
      process.env.UPSTASH_REDIS_REST_URL   = 'https://example.upstash.io';
      process.env.UPSTASH_REDIS_REST_TOKEN = 'upstash-test-token';

      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        ok:   true,
        json: async () => [
          { result: 0 },
          { result: 1 },
          { result: 61 }, // exceeds 60 search calls
          { result: 1 },
        ],
      } as any);

      const res = await checkRateLimitAsync('user-1', 'search');
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(res.backend).toBe('redis');
      expect(res.allowed).toBe(false);

      // Simulate Redis outage -> falls back transparently to memory
      fetchSpy.mockRejectedValueOnce(new Error('network error'));
      const fallbackRes = await checkRateLimitAsync('user-1', 'search');
      expect(fallbackRes.backend).toBe('memory');
      expect(fallbackRes.allowed).toBe(true);
    });
  });
});

