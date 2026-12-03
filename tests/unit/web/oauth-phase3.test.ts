import { describe, it, expect } from 'vitest';
import {
  getRequiredScopeForTool,
  hasRequiredScope,
  parseRequestedScopes,
  parseStrictScopes,
  REMOTE_MCP_SCOPES,
  TOOL_REQUIRED_SCOPE,
} from '../../../web/lib/oauth/scopes';
import {
  isAllowedRedirectUri,
  matchRegisteredRedirectUri,
} from '../../../web/lib/oauth/redirect-uri';
import {
  decryptSecret,
  encryptSecret,
} from '../../../web/lib/oauth/crypto';

describe('OAuth Scopes & Tool Scope Map (Phase 3)', () => {
  it('maps all 8 Phase 2 remote MCP tools to canonical scopes', () => {
    expect(TOOL_REQUIRED_SCOPE.search_repositories).toBe('repos:read');
    expect(TOOL_REQUIRED_SCOPE.search_repositories_semantic).toBe('repos:read');
    expect(TOOL_REQUIRED_SCOPE.get_repository_health).toBe('repos:read');
    expect(TOOL_REQUIRED_SCOPE.get_rate_limit).toBe('repos:read');
    expect(TOOL_REQUIRED_SCOPE.analyze_repository).toBe('analysis:run');
    expect(TOOL_REQUIRED_SCOPE.analyze_forks).toBe('analysis:run');
    expect(TOOL_REQUIRED_SCOPE.get_revival_recommendations).toBe('analysis:run');
    expect(TOOL_REQUIRED_SCOPE.generate_blueprint).toBe('blueprints:generate');
  });

  it('enforces required scope and denies unknown tools by default', () => {
    expect(hasRequiredScope(['repos:read'], 'search_repositories')).toBe(true);
    expect(hasRequiredScope(['repos:read'], 'analyze_repository')).toBe(false);
    expect(hasRequiredScope(['repos:read', 'analysis:run'], 'generate_blueprint')).toBe(false);
    expect(hasRequiredScope(['blueprints:generate'], 'generate_blueprint')).toBe(true);
    expect(hasRequiredScope(['repos:read', 'analysis:run', 'blueprints:generate'], 'unknown_tool')).toBe(false);
    expect(getRequiredScopeForTool('unknown_tool')).toBeUndefined();
  });

  it('parses requested scopes and falls back to REMOTE_MCP_SCOPES when empty/unknown', () => {
    expect(parseRequestedScopes('')).toEqual([...REMOTE_MCP_SCOPES]);
    expect(parseRequestedScopes('openid profile')).toEqual([...REMOTE_MCP_SCOPES]);
    expect(parseRequestedScopes('repos:read analysis:run repos:read')).toEqual([
      'repos:read',
      'analysis:run',
    ]);
  });

  it('reports invalid scopes in strict parser', () => {
    const res = parseStrictScopes('repos:read admin:all');
    expect(res.valid).toEqual(['repos:read']);
    expect(res.invalid).toEqual(['admin:all']);
  });
});

describe('OAuth Redirect URI Validation (T10 Mitigation)', () => {
  it('allows loopback localhost/127.0.0.1 HTTP and HTTPS URIs', () => {
    expect(isAllowedRedirectUri('http://localhost:54321/oauth/callback')).toBe(true);
    expect(isAllowedRedirectUri('http://127.0.0.1:8080/oauth/callback')).toBe(true);
    expect(isAllowedRedirectUri('https://app.kiro.dev/oauth/callback')).toBe(true);
  });

  it('rejects non-localhost HTTP, wildcards, fragments, and userinfo URIs', () => {
    expect(isAllowedRedirectUri('http://evil.example.com/callback')).toBe(false);
    expect(isAllowedRedirectUri('https://evil.example.com/*')).toBe(false);
    expect(isAllowedRedirectUri('http://localhost:8080/cb#fragment')).toBe(false);
    expect(isAllowedRedirectUri('https://user:pass@example.com/cb')).toBe(false);
    expect(isAllowedRedirectUri('javascript:alert(1)')).toBe(false);
  });

  it('matches exact registered URI and RFC 8252 dynamic port loopback URIs', () => {
    expect(
      matchRegisteredRedirectUri('http://localhost:54321/oauth/callback', [
        'http://localhost:54321/oauth/callback',
      ]),
    ).toBe(true);
    expect(
      matchRegisteredRedirectUri('http://localhost:54322/oauth/callback', [
        'http://localhost:54321/oauth/callback',
      ]),
    ).toBe(false);
    // Pre-registered loopback without explicit port (RFC 8252 §7.3)
    expect(
      matchRegisteredRedirectUri('http://localhost:59999/oauth/callback', [
        'http://localhost/oauth/callback',
      ]),
    ).toBe(true);
    expect(
      matchRegisteredRedirectUri('http://localhost:59999/other/path', [
        'http://localhost/oauth/callback',
      ]),
    ).toBe(false);
  });
});

describe('AES-256-GCM Per-User GitHub Token Encryption', () => {
  it('encrypts and decrypts token with unique random IVs and detects tampering', () => {
    const token = 'gho_example_user_github_oauth_token_12345';
    const enc1  = encryptSecret(token);
    const enc2  = encryptSecret(token);

    expect(enc1).not.toBe(token);
    expect(enc1).not.toBe(enc2); // distinct random 12-byte IVs
    expect(decryptSecret(enc1)).toBe(token);
    expect(decryptSecret(enc2)).toBe(token);

    // Tamper with ciphertext
    const parts = enc1.split(':');
    parts[3] = parts[3].slice(0, -2) + 'AA';
    expect(decryptSecret(parts.join(':'))).toBeNull();
    expect(decryptSecret('invalid-format')).toBeNull();
  });
});

