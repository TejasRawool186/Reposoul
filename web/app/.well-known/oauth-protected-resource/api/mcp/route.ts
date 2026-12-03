/**
 * GET /.well-known/oauth-protected-resource/api/mcp
 *
 * Path-scoped RFC 9728 Protected Resource Metadata endpoint.
 * MCP clients (including Kiro) probe `/.well-known/oauth-protected-resource/<resource-path>`
 * first before falling back to `/.well-known/oauth-protected-resource`.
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

