/**
 * GET /.well-known/oauth-authorization-server
 *
 * RFC 8414 OAuth 2.0 Authorization Server Metadata.
 */

import { type NextRequest, NextResponse } from 'next/server';
import {
  buildAuthorizationServerMetadata,
  oauthCorsHeaders,
  oauthJsonResponse,
} from '@/lib/oauth/metadata';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: oauthCorsHeaders() });
}

export async function GET(req: NextRequest) {
  return oauthJsonResponse(buildAuthorizationServerMetadata(req));
}

