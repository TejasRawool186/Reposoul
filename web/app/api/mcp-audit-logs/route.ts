/**
 * GET /api/mcp-audit-logs — return MCP tool invocation audit history for the user
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { listUserAuditLogs } from '@/lib/oauth/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const rawLimit = Number(new URL(req.url).searchParams.get('limit') ?? '50');
    const limit    = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, rawLimit)) : 50;

    const logs = await listUserAuditLogs(userId, limit);
    return NextResponse.json({ logs, total: logs.length });
  } catch (err: any) {
    console.error('[/api/mcp-audit-logs GET]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to fetch MCP audit logs' },
      { status: 500 },
    );
  }
}

