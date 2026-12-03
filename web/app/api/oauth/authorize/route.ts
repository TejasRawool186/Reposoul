/**
 * POST /api/oauth/authorize
 *
 * Called by the Clerk-authenticated consent page (/oauth/authorize) when the
 * user clicks Approve or Deny.
 *
 * On approval:
 *   1. Upserts the user's Supabase profile (if configured) and syncs their
 *      encrypted GitHub OAuth token from Clerk (server-side only).
 *   2. Records the authorization grant in `mcp_connections`.
 *   3. Issues a single-use, PKCE-bound authorization code (5-minute TTL).
 *   4. Returns the exact `redirectUrl` for the browser to navigate back to Kiro.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';
import { isSupabaseConfigured, upsertProfile } from '@/lib/supabase';
import { encryptSecret } from '@/lib/oauth/keys';
import { getIssuerUrl, getResourceIdentifier } from '@/lib/oauth/jwt';
import { parseRequestedScopes } from '@/lib/oauth/scopes';
import {
  createAuthorizationCode,
  createMcpConnection,
  getOAuthClient,
  matchRegisteredRedirectUri,
  saveUserGitHubToken,
} from '@/lib/oauth/store';
import { clearInstallAttempt } from '@/lib/mcp/connection-state';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isValidResource(rawResource: string | null | undefined, req: NextRequest): boolean {
  if (!rawResource) return true;
  const normalized = rawResource.replace(/\/+$/, '');
  const expectedResource = getResourceIdentifier(req);
  const expectedOrigin   = getIssuerUrl(req);
  return normalized === expectedResource || normalized === expectedOrigin;
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const clientId            = String(body.client_id ?? '');
    const redirectUri         = String(body.redirect_uri ?? '');
    const responseType        = String(body.response_type ?? '');
    const codeChallenge       = String(body.code_challenge ?? '');
    const codeChallengeMethod = String(body.code_challenge_method ?? '');
    const state               = typeof body.state === 'string' ? body.state : '';
    const resource            = typeof body.resource === 'string' && body.resource ? body.resource : null;
    const decision            = String(body.decision ?? '');
    const selectedScopes      = Array.isArray(body.scopes)
      ? parseRequestedScopes(body.scopes.join(' '))
      : parseRequestedScopes(typeof body.scope === 'string' ? body.scope : '');

    if (responseType !== 'code') {
      return NextResponse.json({ error: 'response_type must be "code"' }, { status: 400 });
    }
    if (!codeChallenge || codeChallenge.length < 43 || codeChallengeMethod !== 'S256') {
      return NextResponse.json(
        { error: 'PKCE S256 code_challenge is required' },
        { status: 400 },
      );
    }

    const client = await getOAuthClient(clientId);
    if (!client) {
      return NextResponse.json({ error: 'Unknown client_id' }, { status: 400 });
    }
    if (!matchRegisteredRedirectUri(redirectUri, client.redirect_uris)) {
      return NextResponse.json(
        { error: 'redirect_uri does not match registered client redirect_uris' },
        { status: 400 },
      );
    }
    if (!isValidResource(resource, req)) {
      return NextResponse.json(
        { error: 'Invalid target resource identifier' },
        { status: 400 },
      );
    }

    const callbackUrl = new URL(redirectUri);

    if (decision === 'deny') {
      callbackUrl.searchParams.set('error', 'access_denied');
      callbackUrl.searchParams.set('error_description', 'User denied the authorization request');
      if (state) callbackUrl.searchParams.set('state', state);
      return NextResponse.json({ redirectUrl: callbackUrl.toString() });
    }

    if (decision !== 'approve') {
      return NextResponse.json({ error: 'decision must be "approve" or "deny"' }, { status: 400 });
    }

    // Fetch user's GitHub OAuth token from Clerk (server-side only)
    let githubToken = '';
    try {
      const clerk = await clerkClient();
      const tokenRes = await clerk.users.getUserOauthAccessToken(userId, 'github');
      githubToken = tokenRes?.data?.[0]?.token ?? '';
    } catch {
      // User may not have GitHub OAuth linked; continue without failing authorization
    }

    // Ensure profile row exists in Supabase (when configured) & store encrypted token
    let profileId = 'local';
    if (isSupabaseConfigured()) {
      const user = await currentUser();
      const githubAccount = user?.externalAccounts?.find(
        (a) => a.provider === 'github' || a.provider === 'oauth_github',
      );
      profileId = await upsertProfile({
        clerkUserId:          userId,
        githubUsername:       githubAccount?.username ?? user?.username ?? null,
        email:                user?.primaryEmailAddress?.emailAddress ?? null,
        displayName:          user?.fullName ?? user?.firstName ?? null,
        avatarUrl:            user?.imageUrl ?? null,
        githubTokenEncrypted: githubToken ? encryptSecret(githubToken) : null,
      });
    } else if (githubToken) {
      await saveUserGitHubToken(userId, githubToken);
    }

    // Record grant in mcp_connections
    const connectionId = await createMcpConnection({
      profileId,
      clerkUserId:   userId,
      clientId:      client.client_id,
      clientName:    client.client_name,
      grantedScopes: selectedScopes,
    });
    clearInstallAttempt(userId);

    const code = await createAuthorizationCode({
      clientId:      client.client_id,
      profileId,
      clerkUserId:   userId,
      redirectUri,
      codeChallenge,
      scopes:        selectedScopes,
      resource:      resource ?? getResourceIdentifier(req),
      connectionId,
    });

    callbackUrl.searchParams.set('code', code);
    if (state) callbackUrl.searchParams.set('state', state);

    return NextResponse.json({
      redirectUrl:  callbackUrl.toString(),
      connectionId,
    });
  } catch (err: any) {
    console.error('[/api/oauth/authorize]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Authorization failed' },
      { status: 500 },
    );
  }
}

