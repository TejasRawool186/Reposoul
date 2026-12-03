/**
 * REPOSOUL — Remote MCP HTTP Endpoint
 *
 * POST   /api/mcp  — MCP Streamable HTTP (initialize, tools/list, tools/call)
 * GET    /api/mcp  — SSE stream (not used in stateless mode)
 * DELETE /api/mcp  — Session termination (no-op in stateless mode)
 * OPTIONS /api/mcp — CORS preflight
 *
 * Body-read strategy:
 *   Next.js App Router consumes the request body before it reaches user code.
 *   We pre-parse the JSON body here and pass it as `parsedBody` to the MCP
 *   transport so it never tries to re-read the stream (which causes the
 *   "Body is unusable: Body has already been read" error).
 *
 * Authentication:
 *   Phase 3: OAuth 2.1 Bearer JWT validated in server-http.ts (JWKS, iss, aud, exp, scope, revocation).
 */

import { type NextRequest, NextResponse } from 'next/server';

export const runtime  = 'nodejs';
export const dynamic  = 'force-dynamic';
export const maxDuration = 60;  // Vercel Pro: allow 60s for long-running tools

const ALLOWED_ORIGINS = [
  'https://kiro.dev',
  'https://app.kiro.dev',
  'https://reposoul.vercel.app',
  'vscode-webview://',
  'http://localhost:3000',
  'http://localhost:3001',
  ...(process.env.NEXT_PUBLIC_APP_URL ? [process.env.NEXT_PUBLIC_APP_URL] : []),
];

function corsHeaders(origin: string | null): HeadersInit {
  const allowed = origin && ALLOWED_ORIGINS.some(o => origin.startsWith(o))
    ? origin
    : '*';
  return {
    'Access-Control-Allow-Origin':   allowed,
    'Access-Control-Allow-Methods':  'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers':  'Content-Type, Authorization, x-github-token, Mcp-Session-Id, MCP-Protocol-Version',
    'Access-Control-Expose-Headers': 'Mcp-Session-Id, WWW-Authenticate',
    'Access-Control-Max-Age':        '86400',
  };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status:  204,
    headers: corsHeaders(req.headers.get('origin')),
  });
}

async function handleMcp(req: NextRequest): Promise<Response> {
  const origin = req.headers.get('origin');

  try {
    // Pre-parse the JSON body so we can pass it as parsedBody.
    // GET and DELETE requests have no body — only parse for POST.
    let parsedBody: unknown = undefined;
    if (req.method === 'POST') {
      const text = await req.text();
      if (text) {
        try { parsedBody = JSON.parse(text); } catch { /* invalid JSON — let transport handle */ }
      }
    }

    const { handleMcpRequest } = await import('@/lib/mcp/server-http');
    const response = await handleMcpRequest(req, parsedBody);

    // Merge CORS headers
    const cors    = corsHeaders(origin);
    const headers = new Headers(response.headers);
    Object.entries(cors).forEach(([k, v]) => headers.set(k, v as string));

    return new Response(response.body, { status: response.status, headers });
  } catch (err: any) {
    console.error('[/api/mcp]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'MCP server error' },
      { status: 500, headers: corsHeaders(origin) },
    );
  }
}

export const GET    = handleMcp;
export const POST   = handleMcp;
export const DELETE = handleMcp;
