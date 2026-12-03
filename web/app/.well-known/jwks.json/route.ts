/**
 * GET /.well-known/jwks.json
 *
 * Publishes RS256 public keys for validating REPOSOUL MCP OAuth JWTs.
 */

import { NextResponse } from 'next/server';
import { getPublicJwks } from '@/lib/oauth/keys';
import { oauthCorsHeaders } from '@/lib/oauth/metadata';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: oauthCorsHeaders() });
}

export async function GET() {
  const jwks = await getPublicJwks();
  return NextResponse.json(jwks, {
    status: 200,
    headers: {
      ...oauthCorsHeaders(),
      'Cache-Control': 'public, max-age=300',
    },
  });
}

