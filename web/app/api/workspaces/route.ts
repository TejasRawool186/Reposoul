/**
 * GET  /api/workspaces              — list user's workspaces
 * POST /api/workspaces              — register a workspace
 *
 * All operations are scoped to the authenticated Clerk user.
 * Without Supabase, falls back to local JSON (single-user mode).
 * LOCAL_ONLY sub-routes (status, diff, open, monitor, events, tools,
 * validate, release) remain in their own files and are protected by
 * isVercelServerless() guards.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getProfileId, isSupabaseConfigured } from '@/lib/supabase';
import { listWorkspaces, createWorkspace } from '@/lib/db/workspaces-db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function resolveProfileId(): Promise<{ profileId: string } | NextResponse> {
  if (!isSupabaseConfigured()) return { profileId: 'local' };

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const profileId = await getProfileId(userId);
  if (!profileId) {
    return NextResponse.json(
      { error: 'User profile not found. Sign out and sign in again.', code: 'PROFILE_NOT_FOUND' },
      { status: 404 },
    );
  }

  return { profileId };
}

export async function GET(req: NextRequest) {
  try {
    const resolved = await resolveProfileId();
    if (resolved instanceof NextResponse) return resolved;

    const repoFilter = new URL(req.url).searchParams.get('repository') ?? undefined;
    const workspaces = await listWorkspaces(resolved.profileId, repoFilter);

    return NextResponse.json({ workspaces, total: workspaces.length });
  } catch (err: any) {
    console.error('[/api/workspaces GET]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to list workspaces' },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const resolved = await resolveProfileId();
    if (resolved instanceof NextResponse) return resolved;

    const body = await req.json();
    const { repository, workspacePath } = body;

    if (!repository || typeof repository !== 'string') {
      return NextResponse.json({ error: 'repository is required' }, { status: 400 });
    }
    if (!workspacePath || typeof workspacePath !== 'string') {
      return NextResponse.json({ error: 'workspacePath is required' }, { status: 400 });
    }

    const workspace = await createWorkspace(resolved.profileId, {
      repository,
      workspacePath,
      hasClone:      body.hasClone      ?? false,
      hasBlueprint:  body.hasBlueprint  ?? false,
      defaultBranch: body.defaultBranch ?? null,
      headCommit:    body.headCommit    ?? null,
      tags:          body.tags          ?? [],
      statusNote:    body.statusNote    ?? null,
    });

    return NextResponse.json({ workspace }, { status: 201 });
  } catch (err: any) {
    console.error('[/api/workspaces POST]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to register workspace' },
      { status: 500 },
    );
  }
}
