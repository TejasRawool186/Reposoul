/**
 * POST /api/oauth/revoke
 *
 * RFC 7009 OAuth 2.0 Token Revocation.
 * Revokes the underlying `mcp_connections` grant and associated refresh tokens
 * so all access tokens issued for that connection immediately return 401.
 */

import { type NextRequest, NextResponse } from 'next/server';
import { createLocalJWKSet, jwtVerify } from 'jose';
import { getPublicJwks } from '@/lib/oauth/keys';
import { getIssuerUrl } from '@/lib/oauth/jwt';
import {
  oauthCorsHeaders,
  oauthErrorResponse,
  oauthJsonResponse,
} from '@/lib/oauth/metadata';
import { revokeByRefreshToken, revokeMcpConnection } from '@/lib/oauth/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: oauthCorsHeaders() });
}

async function parseRevokeParams(req: NextRequest): Promise<Record<string, string>> {
  const contentType = req.headers.get('content-type') ?? '';
  const text        = await req.text();
  if (contentType.includes('application/json')) {
    const parsed = JSON.parse(text || '{}') as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string') out[k] = v;
    }
    return out;
  }
  const params = new URLSearchParams(text);
  const out: Record<string, string> = {};
  params.forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const params = await parseRevokeParams(req);
    const token  = params.token;
    if (!token) {
      return oauthErrorResponse('invalid_request', 'token parameter is required', 400);
    }

    if (token.startsWith('rs_rt_')) {
      await revokeByRefreshToken(token);
      return oauthJsonResponse({ revoked: true }, 200);
    }

    // Attempt to verify JWT signature (allow expired tokens to still revoke their connection)
    try {
      const jwks   = await getPublicJwks();
      const keySet = createLocalJWKSet(jwks);
      const { payload } = await jwtVerify(token, keySet, {
        algorithms: ['RS256'],
        issuer:     getIssuerUrl(req),
        clockTolerance: 365 * 24 * 60 * 60, // allow revoking expired tokens
      });
      const connectionId = typeof payload.connection_id === 'string' ? payload.connection_id : '';
      if (connectionId) {
        await revokeMcpConnection(connectionId);
      }
    } catch {
      // RFC 7009 §2.2: invalid/unknown tokens still return 200 OK
    }

    return oauthJsonResponse({ revoked: true }, 200);
  } catch (err: any) {
    return oauthErrorResponse('server_error', err?.message ?? 'Revocation failed', 500);
  }
}

