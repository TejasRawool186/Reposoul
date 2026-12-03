/**
 * GET /api/mcp-connections — list all MCP OAuth connections for the authenticated user
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { listUserMcpConnections } from '@/lib/oauth/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const connections = await listUserMcpConnections(userId);
    const activeCount = connections.filter((c) => c.status === 'active').length;

    return NextResponse.json({
      connections,
      total:       connections.length,
      activeCount,
    });
  } catch (err: any) {
    console.error('[/api/mcp-connections GET]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to list MCP connections' },
      { status: 500 },
    );
  }
}

