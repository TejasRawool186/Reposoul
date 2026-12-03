/**
 * REPOSOUL — OAuth 2.1 JWT Issuer & Validator
 *
 * Uses `jose` with RS256 asymmetric keys:
 *   - `issueAccessToken()` signs short-lived JWTs with iss, aud, sub, scope,
 *     client_id, connection_id, jti, iat, exp.
 *   - `verifyAccessToken()` checks signature (public JWK), issuer, audience,
 *     expiry, required claims, AND active `mcp_connections` status (revocation).
 */

import crypto from 'crypto';
import { createLocalJWKSet, jwtVerify, SignJWT } from 'jose';
import { getPublicJwks, getSigningKey } from './keys';
import { isConnectionActive } from './store';

export const ACCESS_TOKEN_TTL_SECONDS = 3600; // 1 hour (T11 mitigation)

export interface VerifiedMcpToken {
  userId:       string; // Clerk user ID (sub)
  clientId:     string;
  connectionId: string;
  scopes:       string[];
  jti:          string;
  exp:          number;
  audience:     string | string[];
}

export class TokenValidationError extends Error {
  readonly code: 'invalid_token' | 'insufficient_scope';
  readonly status: 401 | 403;

  constructor(
    message: string,
    code: 'invalid_token' | 'insufficient_scope' = 'invalid_token',
    status: 401 | 403 = 401,
  ) {
    super(message);
    this.name   = 'TokenValidationError';
    this.code   = code;
    this.status = status;
  }
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

/**
 * Resolve the canonical OAuth Issuer URL.
 * Uses `OAUTH_ISSUER_URL` if configured, otherwise derives origin from request.
 */
export function getIssuerUrl(request?: Request): string {
  if (process.env.OAUTH_ISSUER_URL) {
    return stripTrailingSlash(process.env.OAUTH_ISSUER_URL);
  }
  if (request) {
    try {
      const forwardedHost  = request.headers.get('x-forwarded-host');
      const forwardedProto = request.headers.get('x-forwarded-proto');
      if (forwardedHost) {
        const proto = forwardedProto || 'https';
        return `${proto}://${forwardedHost.split(',')[0].trim()}`;
      }
      return new URL(request.url).origin;
    } catch {
      // fall through
    }
  }
  if (process.env.MCP_SERVER_URL) {
    try {
      return new URL(process.env.MCP_SERVER_URL).origin;
    } catch {
      // fall through
    }
  }
  return 'http://localhost:3000';
}

/**
 * Resolve the canonical MCP Protected Resource Identifier (RFC 9728 / RFC 8707).
 */
export function getResourceIdentifier(request?: Request): string {
  if (process.env.MCP_RESOURCE_IDENTIFIER) {
    return stripTrailingSlash(process.env.MCP_RESOURCE_IDENTIFIER);
  }
  if (process.env.MCP_SERVER_URL) {
    return stripTrailingSlash(process.env.MCP_SERVER_URL);
  }
  return `${getIssuerUrl(request)}/api/mcp`;
}

export async function issueAccessToken(params: {
  clerkUserId:  string;
  clientId:     string;
  connectionId: string;
  scopes:       string[];
  issuer:       string;
  audience:     string;
  ttlSeconds?:  number;
}): Promise<{ accessToken: string; expiresIn: number; jti: string }> {
  const { privateKey, kid } = await getSigningKey();
  const expiresIn = params.ttlSeconds ?? ACCESS_TOKEN_TTL_SECONDS;
  const jti       = crypto.randomUUID();
  const nowSec    = Math.floor(Date.now() / 1000);

  const accessToken = await new SignJWT({
    scope:         params.scopes.join(' '),
    client_id:     params.clientId,
    connection_id: params.connectionId,
  })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT', kid })
    .setIssuer(params.issuer)
    .setSubject(params.clerkUserId)
    .setAudience(params.audience)
    .setJti(jti)
    .setIssuedAt(nowSec)
    .setExpirationTime(nowSec + expiresIn)
    .sign(privateKey);

  return { accessToken, expiresIn, jti };
}

export async function verifyAccessToken(
  token: string,
  request?: Request,
): Promise<VerifiedMcpToken> {
  if (!token) {
    throw new TokenValidationError('Bearer access token required');
  }

  const jwks = await getPublicJwks();
  const keySet = createLocalJWKSet(jwks);
  const expectedIssuer   = getIssuerUrl(request);
  const expectedResource = getResourceIdentifier(request);
  // Accept both `<origin>/api/mcp` and `<origin>` if a client bound audience to origin
  const acceptedAudiences = Array.from(new Set([expectedResource, expectedIssuer]));

  let payload: Record<string, unknown>;
  try {
    const verified = await jwtVerify(token, keySet, {
      algorithms: ['RS256'],
      issuer:     expectedIssuer,
      audience:   acceptedAudiences,
    });
    payload = verified.payload as Record<string, unknown>;
  } catch (err: any) {
    const msg = err?.code === 'ERR_JWT_EXPIRED'
      ? 'Access token has expired'
      : `Invalid access token: ${err?.message ?? 'verification failed'}`;
    throw new TokenValidationError(msg, 'invalid_token', 401);
  }

  const sub          = typeof payload.sub === 'string' ? payload.sub : '';
  const clientId     = typeof payload.client_id === 'string' ? payload.client_id : '';
  const connectionId = typeof payload.connection_id === 'string' ? payload.connection_id : '';
  const jti          = typeof payload.jti === 'string' ? payload.jti : '';
  const exp          = typeof payload.exp === 'number' ? payload.exp : 0;
  const scopeStr     = typeof payload.scope === 'string' ? payload.scope : '';

  if (!sub || !connectionId || !clientId) {
    throw new TokenValidationError('Token missing required identity or connection claims');
  }

  // Enforce revocation against mcp_connections
  const active = await isConnectionActive(connectionId);
  if (!active) {
    throw new TokenValidationError('Authorization has been revoked or does not exist');
  }

  const scopes = scopeStr.split(/\s+/).filter(Boolean);

  return {
    userId:       sub,
    clientId,
    connectionId,
    scopes,
    jti,
    exp,
    audience:     (payload.aud as string | string[]) ?? expectedResource,
  };
}
