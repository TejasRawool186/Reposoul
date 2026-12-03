/**
 * GET    /api/mcp-connection — current Kiro connection state + credential-free install links
 * POST   /api/mcp-connection — record install click / OAuth pending / error / disconnect
 * DELETE /api/mcp-connection — revoke active Kiro MCP connections for the current user
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { buildKiroInstallLinks, resolvePublicMcpUrl } from '@/lib/kiro-install';
import { getIssuerUrl } from '@/lib/oauth/jwt';
import {
  clearInstallAttempt,
  disconnectKiroConnections,
  getKiroConnectionSnapshot,
  markInstallAttempt,
} from '@/lib/mcp/connection-state';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function buildInstallPayload(req: NextRequest) {
  const origin       = getIssuerUrl(req);
  const mcpServerUrl = resolvePublicMcpUrl(origin);
  return buildKiroInstallLinks({ mcpServerUrl });
}

export async function GET(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const [snapshot, install] = await Promise.all([
      getKiroConnectionSnapshot(userId),
      Promise.resolve(buildInstallPayload(req)),
    ]);

    return NextResponse.json({
      ...snapshot,
      install,
    });
  } catch (err: any) {
    console.error('[/api/mcp-connection GET]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to fetch MCP connection status' },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'JSON body is required' }, { status: 400 });
    }

    const action = String(body.action ?? '');

    if (action === 'link_opened' || action === 'oauth_pending') {
      markInstallAttempt(userId, action);
    } else if (action === 'error') {
      const msg = typeof body.errorMessage === 'string' && body.errorMessage.trim()
        ? body.errorMessage.trim().slice(0, 300)
        : 'Kiro connection failed.';
      markInstallAttempt(userId, 'error', msg);
    } else if (action === 'reset') {
      clearInstallAttempt(userId);
    } else if (action === 'disconnect' || action === 'revoke') {
      const { revokedCount, snapshot } = await disconnectKiroConnections(userId);
      return NextResponse.json({
        ...snapshot,
        revokedCount,
        install: buildInstallPayload(req),
      });
    } else {
      return NextResponse.json(
        { error: `Unsupported action: ${action}` },
        { status: 400 },
      );
    }

    const snapshot = await getKiroConnectionSnapshot(userId);
    return NextResponse.json({
      ...snapshot,
      install: buildInstallPayload(req),
    });
  } catch (err: any) {
    console.error('[/api/mcp-connection POST]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to update MCP connection state' },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { revokedCount, snapshot } = await disconnectKiroConnections(userId);
    return NextResponse.json({
      ...snapshot,
      revokedCount,
      install: buildInstallPayload(req),
    });
  } catch (err: any) {
    console.error('[/api/mcp-connection DELETE]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to revoke MCP connection' },
      { status: 500 },
    );
  }
}

