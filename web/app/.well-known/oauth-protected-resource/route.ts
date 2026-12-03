/**
 * GET /.well-known/oauth-protected-resource
 *
 * RFC 9728 OAuth 2.0 Protected Resource Metadata for the REPOSOUL Remote MCP Server.
 */

import { type NextRequest, NextResponse } from 'next/server';
import {
  buildProtectedResourceMetadata,
  oauthCorsHeaders,
  oauthJsonResponse,
} from '@/lib/oauth/metadata';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: oauthCorsHeaders() });
}

export async function GET(req: NextRequest) {
  return oauthJsonResponse(buildProtectedResourceMetadata(req));
}

