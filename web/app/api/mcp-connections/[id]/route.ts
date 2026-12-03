/**
 * DELETE /api/mcp-connections/[id] — revoke a specific MCP connection owned by the user
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getProfileId, isSupabaseConfigured } from '@/lib/supabase';
import { revokeMcpConnection } from '@/lib/oauth/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'Connection ID is required' }, { status: 400 });
    }

    let expectedProfileId: string | undefined;
    if (isSupabaseConfigured()) {
      const profileId = await getProfileId(userId);
      if (!profileId) {
        return NextResponse.json({ error: 'Connection not found' }, { status: 404 });
      }
      expectedProfileId = profileId;
    }

    const revoked = await revokeMcpConnection(id, expectedProfileId);
    if (!revoked) {
      return NextResponse.json(
        { error: 'Connection not found or already revoked' },
        { status: 404 },
      );
    }

    return NextResponse.json({ revoked: true, id });
  } catch (err: any) {
    console.error('[/api/mcp-connections/[id] DELETE]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to revoke MCP connection' },
      { status: 500 },
    );
  }
}

