/**
 * DELETE /api/agent/devices/[id] — revoke a paired Local Agent immediately
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getProfileId, isSupabaseConfigured } from '@/lib/supabase';
import { revokeLocalAgent } from '@/lib/agent/store';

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
    let profileId = 'local';
    if (isSupabaseConfigured()) {
      const resolved = await getProfileId(userId);
      if (!resolved) {
        return NextResponse.json({ error: 'Device not found' }, { status: 404 });
      }
      profileId = resolved;
    }

    const revoked = await revokeLocalAgent(profileId, id);
    if (!revoked) {
      return NextResponse.json(
        { error: 'Device not found or already revoked' },
        { status: 404 },
      );
    }

    return NextResponse.json({ revoked: true, id });
  } catch (err: any) {
    console.error('[/api/agent/devices/[id] DELETE]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to revoke device' },
      { status: 500 },
    );
  }
}

