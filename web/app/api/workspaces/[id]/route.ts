/**
 * GET    /api/workspaces/[id]       — get a single workspace
 * PATCH  /api/workspaces/[id]       — update workspace fields
 * DELETE /api/workspaces/[id]       — remove workspace from registry
 *
 * All operations enforce ownership: the workspace must belong to the
 * authenticated user. Without Supabase, falls back to local JSON.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getProfileId, isSupabaseConfigured } from '@/lib/supabase';
import {
  getWorkspace,
  patchWorkspace,
  removeWorkspace,
  touchWorkspace,
} from '@/lib/db/workspaces-db';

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
      { error: 'User profile not found.', code: 'PROFILE_NOT_FOUND' },
      { status: 404 },
    );
  }

  return { profileId };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const resolved = await resolveProfileId();
    if (resolved instanceof NextResponse) return resolved;

    const workspace = await getWorkspace(resolved.profileId, id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }

    await touchWorkspace(resolved.profileId, id);
    return NextResponse.json({ workspace });
  } catch (err: any) {
    console.error('[/api/workspaces/[id] GET]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to get workspace' },
      { status: 500 },
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const resolved = await resolveProfileId();
    if (resolved instanceof NextResponse) return resolved;

    const body = await req.json();

    // Only allow patching safe fields
    const patch: Parameters<typeof patchWorkspace>[2] = {};
    if (body.status        !== undefined) patch.status        = body.status;
    if (body.statusNote    !== undefined) patch.statusNote    = body.statusNote;
    if (body.tags          !== undefined) patch.tags          = body.tags;
    if (body.hasClone      !== undefined) patch.hasClone      = body.hasClone;
    if (body.hasBlueprint  !== undefined) patch.hasBlueprint  = body.hasBlueprint;
    if (body.defaultBranch !== undefined) patch.defaultBranch = body.defaultBranch;
    if (body.headCommit    !== undefined) patch.headCommit    = body.headCommit;

    const updated = await patchWorkspace(resolved.profileId, id, patch);
    if (!updated) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }

    return NextResponse.json({ workspace: updated });
  } catch (err: any) {
    console.error('[/api/workspaces/[id] PATCH]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to update workspace' },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const resolved = await resolveProfileId();
    if (resolved instanceof NextResponse) return resolved;

    const removed = await removeWorkspace(resolved.profileId, id);
    if (!removed) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('[/api/workspaces/[id] DELETE]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to delete workspace' },
      { status: 500 },
    );
  }
}
