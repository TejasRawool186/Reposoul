/**
 * GET /api/workspaces/[id]/tasks — durable cloud task/validation event history
 *
 * Scoped by Clerk `auth()` + workspace ownership (`getWorkspace(profileId, id)`).
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getProfileId, isSupabaseConfigured } from '@/lib/supabase';
import { getWorkspace } from '@/lib/db/workspaces-db';
import { listWorkspaceTasks } from '@/lib/db/tasks-db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    let profileId = 'local';

    if (isSupabaseConfigured()) {
      const { userId } = await auth();
      if (!userId) {
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
      }
      const resolved = await getProfileId(userId);
      if (!resolved) {
        return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
      }
      profileId = resolved;
    }

    const workspace = await getWorkspace(profileId, id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }

    const rawLimit = Number(new URL(req.url).searchParams.get('limit') ?? '100');
    const limit    = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, rawLimit)) : 100;
    const tasks    = await listWorkspaceTasks(profileId, id, limit);

    return NextResponse.json({ tasks, total: tasks.length });
  } catch (err: any) {
    console.error('[/api/workspaces/[id]/tasks GET]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to fetch workspace tasks' },
      { status: 500 },
    );
  }
}

