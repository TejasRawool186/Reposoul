/**
 * GET  /api/saved-repos        — list user's saved repositories
 * POST /api/saved-repos        — save a repository
 * DELETE /api/saved-repos?id=  — remove a saved repository
 *
 * All operations are scoped to the authenticated Clerk user.
 * Without Supabase configured, falls back to local JSON file (single-user mode).
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getProfileId, isSupabaseConfigured } from '@/lib/supabase';
import {
  listSavedRepos,
  saveRepo,
  removeSavedRepo,
} from '@/lib/db/saved-repos-db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Resolve the profile ID for the current user, or return a 401 response. */
async function resolveProfileId(): Promise<{ profileId: string } | NextResponse> {
  if (!isSupabaseConfigured()) {
    // Local single-user mode — no auth needed, use a placeholder ID
    return { profileId: 'local' };
  }

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const profileId = await getProfileId(userId);
  if (!profileId) {
    // Profile not yet created — user needs to visit /api/profile first.
    // This happens if Supabase is newly configured for an existing Clerk user.
    return NextResponse.json(
      {
        error: 'User profile not found. Sign out and sign in again to create your profile.',
        code: 'PROFILE_NOT_FOUND',
      },
      { status: 404 },
    );
  }

  return { profileId };
}

export async function GET(_req: NextRequest) {
  try {
    const resolved = await resolveProfileId();
    if (resolved instanceof NextResponse) return resolved;
    const { profileId } = resolved;

    const repos = await listSavedRepos(profileId);
    return NextResponse.json({ repos, total: repos.length });
  } catch (err: any) {
    console.error('[/api/saved-repos GET]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to list saved repos' },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const resolved = await resolveProfileId();
    if (resolved instanceof NextResponse) return resolved;
    const { profileId } = resolved;

    const body = await req.json();
    if (!body?.repository?.full_name) {
      return NextResponse.json(
        { error: 'repository.full_name is required' },
        { status: 400 },
      );
    }

    const entry = await saveRepo(
      profileId,
      body.repository,
      body.note   ?? null,
      body.tags   ?? [],
    );

    return NextResponse.json({ repo: entry }, { status: 201 });
  } catch (err: any) {
    console.error('[/api/saved-repos POST]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to save repo' },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const resolved = await resolveProfileId();
    if (resolved instanceof NextResponse) return resolved;
    const { profileId } = resolved;

    const id = new URL(req.url).searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'id query param is required' }, { status: 400 });
    }

    const removed = await removeSavedRepo(profileId, id);
    if (!removed) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('[/api/saved-repos DELETE]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to remove saved repo' },
      { status: 500 },
    );
  }
}
