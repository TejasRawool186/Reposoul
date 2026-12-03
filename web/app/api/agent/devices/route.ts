/**
 * GET /api/agent/devices — list all paired & revoked Local Agents for the authenticated user
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getProfileId, isSupabaseConfigured } from '@/lib/supabase';
import { listUserLocalAgents } from '@/lib/agent/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    let profileId = 'local';
    if (isSupabaseConfigured()) {
      const resolved = await getProfileId(userId);
      if (!resolved) {
        return NextResponse.json({ devices: [], total: 0, activeCount: 0 });
      }
      profileId = resolved;
    }

    const devices     = await listUserLocalAgents(profileId);
    const activeCount = devices.filter((d) => !d.revoked_at).length;

    return NextResponse.json({
      devices,
      total:       devices.length,
      activeCount,
    });
  } catch (err: any) {
    console.error('[/api/agent/devices GET]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to list local devices' },
      { status: 500 },
    );
  }
}

