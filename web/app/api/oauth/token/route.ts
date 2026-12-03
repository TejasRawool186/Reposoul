/**
 * POST /api/oauth/token
 *
 * OAuth 2.1 Token Endpoint supporting:
 *   - `grant_type=authorization_code` with mandatory PKCE S256 verification
 *   - `grant_type=refresh_token` with refresh token rotation
 */

import crypto from 'crypto';
import { type NextRequest, NextResponse } from 'next/server';
import {
  getIssuerUrl,
  getResourceIdentifier,
  issueAccessToken,
} from '@/lib/oauth/jwt';
import {
  oauthCorsHeaders,
  oauthErrorResponse,
  oauthJsonResponse,
} from '@/lib/oauth/metadata';
import {
  consumeAuthorizationCode,
  createRefreshToken,
  isConnectionActive,
  rotateRefreshToken,
} from '@/lib/oauth/store';
import { checkRateLimitAsync, extractClientIp } from '@/lib/mcp/rate-limiter';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: oauthCorsHeaders() });
}

async function parseTokenParams(req: NextRequest): Promise<Record<string, string>> {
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

function verifyPkceS256(codeVerifier: string, expectedChallenge: string): boolean {
  if (!codeVerifier || codeVerifier.length < 43 || codeVerifier.length > 128) {
    return false;
  }
  const computed = crypto.createHash('sha256').update(codeVerifier, 'ascii').digest('base64url');
  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(expectedChallenge, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
    const rl = await checkRateLimitAsync(extractClientIp(req), 'oauth');
    if (!rl.allowed) {
      return oauthErrorResponse('rate_limit_exceeded', 'Too many token requests', 429);
    }
    const params    = await parseTokenParams(req);
    const grantType = params.grant_type;

    if (grantType === 'authorization_code') {
      const code         = params.code;
      const clientId     = params.client_id;
      const redirectUri  = params.redirect_uri;
      const codeVerifier = params.code_verifier;

      if (!code || !clientId || !redirectUri || !codeVerifier) {
        return oauthErrorResponse(
          'invalid_request',
          'code, client_id, redirect_uri, and code_verifier are required',
          400,
        );
      }

      const authCode = await consumeAuthorizationCode(code);
      if (!authCode) {
        return oauthErrorResponse(
          'invalid_grant',
          'Authorization code is invalid, expired, or already used',
          400,
        );
      }

      if (authCode.client_id !== clientId) {
        return oauthErrorResponse('invalid_grant', 'client_id mismatch', 400);
      }
      if (authCode.redirect_uri !== redirectUri) {
        return oauthErrorResponse('invalid_grant', 'redirect_uri mismatch', 400);
      }
      if (!verifyPkceS256(codeVerifier, authCode.code_challenge)) {
        return oauthErrorResponse('invalid_grant', 'PKCE code_verifier verification failed', 400);
      }

      const active = await isConnectionActive(authCode.connection_id);
      if (!active) {
        return oauthErrorResponse('invalid_grant', 'Authorization grant has been revoked', 400);
      }

      const issuer   = getIssuerUrl(req);
      const audience = (params.resource || authCode.resource || getResourceIdentifier(req)).replace(/\/+$/, '');

      const { accessToken, expiresIn } = await issueAccessToken({
        clerkUserId:  authCode.clerk_user_id,
        clientId:     authCode.client_id,
        connectionId: authCode.connection_id,
        scopes:       authCode.scopes,
        issuer,
        audience,
      });

      const refreshToken = await createRefreshToken({
        connectionId: authCode.connection_id,
        clientId:     authCode.client_id,
        profileId:    authCode.user_id,
        clerkUserId:  authCode.clerk_user_id,
        scopes:       authCode.scopes,
        resource:     audience,
      });

      return oauthJsonResponse({
        access_token:  accessToken,
        token_type:    'Bearer',
        expires_in:    expiresIn,
        refresh_token: refreshToken,
        scope:         authCode.scopes.join(' '),
      });
    }

    if (grantType === 'refresh_token') {
      const refreshToken = params.refresh_token;
      const clientId     = params.client_id;

      if (!refreshToken || !clientId) {
        return oauthErrorResponse(
          'invalid_request',
          'refresh_token and client_id are required',
          400,
        );
      }

      const rotated = await rotateRefreshToken(refreshToken, clientId);
      if (!rotated) {
        return oauthErrorResponse(
          'invalid_grant',
          'Refresh token is invalid, expired, or revoked',
          400,
        );
      }

      const issuer   = getIssuerUrl(req);
      const audience = (params.resource || rotated.record.resource || getResourceIdentifier(req)).replace(/\/+$/, '');

      const { accessToken, expiresIn } = await issueAccessToken({
        clerkUserId:  rotated.record.clerk_user_id,
        clientId:     rotated.record.client_id,
        connectionId: rotated.record.connection_id,
        scopes:       rotated.record.scopes,
        issuer,
        audience,
      });

      return oauthJsonResponse({
        access_token:  accessToken,
        token_type:    'Bearer',
        expires_in:    expiresIn,
        refresh_token: rotated.newRefreshToken,
        scope:         rotated.record.scopes.join(' '),
      });
    }

    return oauthErrorResponse(
      'unsupported_grant_type',
      `Unsupported grant_type: ${grantType ?? '(missing)'}`,
      400,
    );
  } catch (err: any) {
    console.error('[/api/oauth/token]', err?.message);
    return oauthErrorResponse('server_error', err?.message ?? 'Token issuance failed', 500);
  }
}

