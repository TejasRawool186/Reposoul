/**
 * POST /api/profile   — upsert profile row for the authenticated Clerk user
 * GET  /api/profile   — return the current user's profile
 *
 * Called automatically after sign-in by the dashboard to ensure the
 * profiles table row exists before any other API calls are made.
 *
 * When Supabase is not configured, returns a synthetic local profile
 * so the UI works in single-user local mode.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';
import { upsertProfile, getProfileId, isSupabaseConfigured } from '@/lib/supabase';
import { encryptSecret } from '@/lib/oauth/keys';
import { saveUserGitHubToken } from '@/lib/oauth/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Synthetic profile shape returned when Supabase is not configured. */
function localProfile(userId: string | null) {
  return {
    id:              'local',
    clerk_user_id:   userId ?? 'local',
    github_username: null,
    email:           null,
    display_name:    'Local User',
    avatar_url:      null,
    mode:            'local',
  };
}

export async function POST(_req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    // Sync user's GitHub OAuth token from Clerk (server-side only, encrypted at rest)
    let githubToken = '';
    try {
      const clerk    = await clerkClient();
      const tokenRes = await clerk.users.getUserOauthAccessToken(userId, 'github');
      githubToken    = tokenRes?.data?.[0]?.token ?? '';
    } catch {
      // Optional — user may not have GitHub OAuth linked
    }

    if (!isSupabaseConfigured()) {
      if (githubToken) {
        await saveUserGitHubToken(userId, githubToken).catch(() => {});
      }
      return NextResponse.json({ profile: localProfile(userId) });
    }

    // Fetch Clerk user metadata for profile enrichment
    const user = await currentUser();
    const githubAccount = user?.externalAccounts?.find(
      (a) => a.provider === 'github' || a.provider === 'oauth_github',
    );

    const profileId = await upsertProfile({
      clerkUserId:          userId,
      githubUsername:       githubAccount?.username ?? user?.username ?? null,
      email:                user?.primaryEmailAddress?.emailAddress ?? null,
      displayName:          user?.fullName ?? user?.firstName ?? null,
      avatarUrl:            user?.imageUrl ?? null,
      githubTokenEncrypted: githubToken ? encryptSecret(githubToken) : null,
    });

    return NextResponse.json({
      profile: {
        id:              profileId,
        clerk_user_id:   userId,
        github_username: githubAccount?.username ?? null,
        display_name:    user?.fullName ?? null,
        avatar_url:      user?.imageUrl ?? null,
      },
    });
  } catch (err: any) {
    console.error('[/api/profile POST]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to upsert profile' },
      { status: 500 },
    );
  }
}

export async function GET(_req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ profile: localProfile(userId) });
    }

    const profileId = await getProfileId(userId);
    if (!profileId) {
      return NextResponse.json(
        { error: 'Profile not found — call POST /api/profile to create it.', code: 'PROFILE_NOT_FOUND' },
        { status: 404 },
      );
    }

    return NextResponse.json({ profile: { id: profileId, clerk_user_id: userId } });
  } catch (err: any) {
    console.error('[/api/profile GET]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to get profile' },
      { status: 500 },
    );
  }
}
