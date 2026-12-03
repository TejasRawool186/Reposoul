/**
 * POST /api/oauth/register
 *
 * RFC 7591 OAuth 2.0 Dynamic Client Registration (DCR).
 * Kiro IDE automatically calls this endpoint when connecting to a remote MCP
 * server without a pre-registered `oauth.clientId` in `mcp.json`.
 */

import { type NextRequest, NextResponse } from 'next/server';
import {
  oauthCorsHeaders,
  oauthErrorResponse,
  oauthJsonResponse,
} from '@/lib/oauth/metadata';
import { registerOAuthClient } from '@/lib/oauth/store';
import { checkRateLimitAsync, extractClientIp } from '@/lib/mcp/rate-limiter';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: oauthCorsHeaders() });
}

export async function POST(req: NextRequest) {
  try {
    const rl = await checkRateLimitAsync(extractClientIp(req), 'oauth');
    if (!rl.allowed) {
      return oauthErrorResponse('rate_limit_exceeded', 'Too many client registration requests', 429);
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return oauthErrorResponse('invalid_request', 'JSON request body is required', 400);
    }

    if (
      body.token_endpoint_auth_method !== undefined &&
      body.token_endpoint_auth_method !== 'none'
    ) {
      return oauthErrorResponse(
        'invalid_client_metadata',
        'Only public PKCE clients (token_endpoint_auth_method: "none") are supported',
        400,
      );
    }

    const record = await registerOAuthClient({
      client_name:                typeof body.client_name === 'string' ? body.client_name : 'MCP Client',
      redirect_uris:              body.redirect_uris,
      grant_types:                Array.isArray(body.grant_types) ? body.grant_types : undefined,
      response_types:             Array.isArray(body.response_types) ? body.response_types : undefined,
      token_endpoint_auth_method: 'none',
      scope:                      typeof body.scope === 'string' ? body.scope : undefined,
    });

    return oauthJsonResponse(
      {
        client_id:                  record.client_id,
        client_id_issued_at:        Math.floor(Date.parse(record.created_at) / 1000),
        client_name:                record.client_name,
        redirect_uris:              record.redirect_uris,
        grant_types:                record.grant_types,
        response_types:             record.response_types,
        token_endpoint_auth_method: record.token_endpoint_auth_method,
        scope:                      record.scopes.join(' '),
      },
      201,
    );
  } catch (err: any) {
    return oauthErrorResponse(
      'invalid_client_metadata',
      err?.message ?? 'Client registration failed',
      400,
    );
  }
}

