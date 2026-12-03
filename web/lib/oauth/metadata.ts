/**
 * REPOSOUL — Shared OAuth Metadata & CORS Helpers
 */

import { NextResponse } from 'next/server';
import { getIssuerUrl, getResourceIdentifier } from './jwt';
import { REMOTE_MCP_SCOPES } from './scopes';

export function oauthCorsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin':  '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, MCP-Protocol-Version',
    'Access-Control-Max-Age':       '86400',
  };
}

export function buildProtectedResourceMetadata(request: Request) {
  const issuer   = getIssuerUrl(request);
  const resource = getResourceIdentifier(request);
  return {
    resource,
    authorization_servers:    [issuer],
    scopes_supported:         [...REMOTE_MCP_SCOPES],
    bearer_methods_supported: ['header'],
    resource_name:            'REPOSOUL Remote MCP Server',
    resource_documentation:   `${issuer}/settings`,
  };
}

export function buildAuthorizationServerMetadata(request: Request) {
  const issuer = getIssuerUrl(request);
  return {
    issuer,
    authorization_endpoint:                `${issuer}/oauth/authorize`,
    token_endpoint:                        `${issuer}/api/oauth/token`,
    registration_endpoint:                 `${issuer}/api/oauth/register`,
    revocation_endpoint:                   `${issuer}/api/oauth/revoke`,
    jwks_uri:                              `${issuer}/.well-known/jwks.json`,
    response_types_supported:              ['code'],
    response_modes_supported:              ['query'],
    grant_types_supported:                 ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported:      ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported:                      [...REMOTE_MCP_SCOPES],
  };
}

export function oauthJsonResponse(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      ...oauthCorsHeaders(),
      'Cache-Control': 'no-store',
    },
  });
}

export function oauthErrorResponse(
  error: string,
  errorDescription: string,
  status = 400,
): NextResponse {
  return oauthJsonResponse(
    { error, error_description: errorDescription },
    status,
  );
}

