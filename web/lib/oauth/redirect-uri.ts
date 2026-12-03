/**
 * REPOSOUL — OAuth Redirect URI Validation (T10 Mitigation)
 *
 * Pure URL validation helpers with zero external dependencies.
 */

/**
 * Validates OAuth redirect URIs strictly:
 *   - Must parse as a valid URL with no fragment (#), no wildcards (*), and no userinfo
 *   - Must be either:
 *       * `http://localhost[:port]/...` or `http://127.0.0.1[:port]/...` (RFC 8252 loopback)
 *       * `https://...`
 */
export function isAllowedRedirectUri(rawUri: string): boolean {
  if (!rawUri || rawUri.includes('*') || rawUri.includes('#')) return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUri);
  } catch {
    return false;
  }
  if (parsed.username || parsed.password) return false;
  if (parsed.protocol === 'https:') return true;
  if (parsed.protocol === 'http:') {
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1';
  }
  return false;
}

/**
 * Matches a requested redirect_uri against a client's registered redirect_uris.
 * - HTTPS URIs: exact string equality.
 * - Loopback URIs (`http://localhost` / `http://127.0.0.1`):
 *   exact match OR RFC 8252 §7.3 dynamic port match when pre-registered URI omits port.
 */
export function matchRegisteredRedirectUri(
  requestedUri: string,
  registeredUris: readonly string[],
): boolean {
  if (!isAllowedRedirectUri(requestedUri)) return false;
  if (registeredUris.includes(requestedUri)) return true;

  let reqUrl: URL;
  try {
    reqUrl = new URL(requestedUri);
  } catch {
    return false;
  }

  if (
    reqUrl.protocol === 'http:' &&
    (reqUrl.hostname === 'localhost' || reqUrl.hostname === '127.0.0.1')
  ) {
    return registeredUris.some((reg) => {
      try {
        const regUrl = new URL(reg);
        return (
          regUrl.protocol === 'http:' &&
          regUrl.port === '' &&
          regUrl.hostname === reqUrl.hostname &&
          regUrl.pathname === reqUrl.pathname
        );
      } catch {
        return false;
      }
    });
  }

  return false;
}

