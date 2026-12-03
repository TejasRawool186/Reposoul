/**
 * POST /api/agent/pair
 *
 * Device pairing endpoint:
 *   - `action: 'start'` (agent): generates 6-character pairing code (60s TTL) + pairingSecret
 *   - `action: 'poll'`  (agent): checks if user claimed the code and delivers deviceToken once
 *   - `action: 'claim'` (dashboard, Clerk auth required): verifies 6-char code and creates `local_agents` row
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth, currentUser } from '@clerk/nextjs/server';
import { getProfileId, isSupabaseConfigured, upsertProfile } from '@/lib/supabase';
import {
  claimAgentPairing,
  pollAgentPairing,
  startAgentPairing,
} from '@/lib/agent/store';
import { checkRateLimitAsync, extractClientIp } from '@/lib/mcp/rate-limiter';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const rl = await checkRateLimitAsync(extractClientIp(req), 'pair');
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many pairing requests. Retry shortly.' },
        {
          status: 429,
          headers: { 'Retry-After': String(Math.max(1, Math.ceil(rl.retryAfter / 1000))) },
        },
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'JSON request body is required' }, { status: 400 });
    }

    const action = String(body.action ?? '');

    if (action === 'start') {
      const deviceName   = String(body.deviceName ?? '').trim() || 'REPOSOUL Local Agent';
      const platform     = String(body.platform ?? '').trim() || 'unknown';
      const hostname     = typeof body.hostname === 'string' ? body.hostname.trim() : null;
      const allowedRoots = Array.isArray(body.allowedRoots)
        ? body.allowedRoots.filter((r: unknown): r is string => typeof r === 'string' && r.trim().length > 0)
        : [];
      const capabilities = body.capabilities && typeof body.capabilities === 'object'
        ? (body.capabilities as Record<string, unknown>)
        : {};

      const started = await startAgentPairing({
        deviceName,
        platform,
        hostname,
        allowedRoots,
        capabilities,
      });

      return NextResponse.json(started, { status: 201 });
    }

    if (action === 'poll') {
      const code          = String(body.code ?? '');
      const pairingSecret = String(body.pairingSecret ?? '');
      if (!code || !pairingSecret) {
        return NextResponse.json(
          { error: 'code and pairingSecret are required' },
          { status: 400 },
        );
      }

      const status = await pollAgentPairing({ code, pairingSecret });
      return NextResponse.json(status);
    }

    if (action === 'claim') {
      const { userId } = await auth();
      if (!userId) {
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
      }

      const code = String(body.code ?? '').trim();
      if (!code) {
        return NextResponse.json({ error: '6-character pairing code is required' }, { status: 400 });
      }

      let profileId = 'local';
      if (isSupabaseConfigured()) {
        profileId = (await getProfileId(userId)) ?? '';
        if (!profileId) {
          const user = await currentUser();
          const gh = user?.externalAccounts?.find((a) => a.provider === 'github');
          profileId = await upsertProfile({
            clerkUserId:    userId,
            githubUsername: gh?.username ?? user?.username ?? null,
            email:          user?.primaryEmailAddress?.emailAddress ?? null,
            displayName:    user?.fullName ?? user?.firstName ?? null,
            avatarUrl:      user?.imageUrl ?? null,
          });
        }
      }

      const agent = await claimAgentPairing({ code, profileId });
      if (!agent) {
        return NextResponse.json(
          { error: 'Pairing code is invalid, already used, or expired (60-second limit).' },
          { status: 400 },
        );
      }

      return NextResponse.json({ paired: true, agent }, { status: 201 });
    }

    return NextResponse.json({ error: `Unsupported pairing action: ${action}` }, { status: 400 });
  } catch (err: any) {
    console.error('[/api/agent/pair POST]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Agent pairing error' },
      { status: 500 },
    );
  }
}

