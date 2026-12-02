/**
 * GET    /api/search-history        — list user's search history
 * POST   /api/search-history        — record a search
 * DELETE /api/search-history?id=    — remove one entry
 * DELETE /api/search-history        — clear all entries
 *
 * All operations are scoped to the authenticated Clerk user.
 * Without Supabase configured, falls back to local JSON file.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getProfileId, isSupabaseConfigured } from '@/lib/supabase';
import {
  listSearchHistory,
  recordSearch,
  removeSearchEntry,
  clearSearchHistory,
} from '@/lib/db/search-history-db';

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

export async function GET(_req: NextRequest) {
  try {
    const resolved = await resolveProfileId();
    if (resolved instanceof NextResponse) return resolved;

    const history = await listSearchHistory(resolved.profileId);
    return NextResponse.json({ history });
  } catch (err: any) {
    console.error('[/api/search-history GET]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const resolved = await resolveProfileId();
    if (resolved instanceof NextResponse) return resolved;

    const body = await req.json();
    if (!body?.query) {
      return NextResponse.json({ error: 'query is required' }, { status: 400 });
    }

    const entry = await recordSearch(
      resolved.profileId,
      body.query,
      body.type        ?? 'structured',
      body.resultsCount ?? 0,
    );

    return NextResponse.json({ entry }, { status: 201 });
  } catch (err: any) {
    console.error('[/api/search-history POST]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const resolved = await resolveProfileId();
    if (resolved instanceof NextResponse) return resolved;

    const id = new URL(req.url).searchParams.get('id');

    if (id) {
      await removeSearchEntry(resolved.profileId, id);
    } else {
      await clearSearchHistory(resolved.profileId);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('[/api/search-history DELETE]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Failed' }, { status: 500 });
  }
}
