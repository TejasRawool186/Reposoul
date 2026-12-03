/**
 * GET /oauth/authorize
 *
 * Clerk-protected OAuth 2.1 Authorization & Consent Screen.
 * Unauthenticated users are automatically redirected to /sign-in by Clerk
 * middleware (`web/proxy.ts`) and returned here after sign-in.
 */

import React from 'react';
import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import {
  OAuthConsentClient,
  type ConsentScopeItem,
} from '@/components/OAuthConsentClient';
import {
  parseRequestedScopes,
  SCOPE_DESCRIPTIONS,
} from '@/lib/oauth/scopes';
import {
  getOAuthClient,
  matchRegisteredRedirectUri,
} from '@/lib/oauth/store';
import { markInstallAttempt } from '@/lib/mcp/connection-state';

export const dynamic = 'force-dynamic';

interface SearchParams {
  [key: string]: string | string[] | undefined;
}

function firstParam(sp: SearchParams, key: string): string {
  const v = sp[key];
  if (Array.isArray(v)) return v[0] ?? '';
  return v ?? '';
}

function InvalidAuthRequest({ reason }: { reason: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-xl border border-red-500/40 bg-surface p-6 text-center space-y-3">
        <div className="text-lg font-display text-red-300">
          Invalid OAuth Authorization Request
        </div>
        <p className="text-sm text-text-secondary">{reason}</p>
      </div>
    </div>
  );
}

export default async function OAuthAuthorizePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }

  const sp                  = await searchParams;
  const responseType        = firstParam(sp, 'response_type');
  const clientId            = firstParam(sp, 'client_id');
  const redirectUri         = firstParam(sp, 'redirect_uri');
  const codeChallenge       = firstParam(sp, 'code_challenge');
  const codeChallengeMethod = firstParam(sp, 'code_challenge_method');
  const state               = firstParam(sp, 'state');
  const scope               = firstParam(sp, 'scope');
  const resource            = firstParam(sp, 'resource');

  if (responseType !== 'code') {
    return <InvalidAuthRequest reason='Missing or unsupported response_type (expected "code").' />;
  }
  if (!clientId) {
    return <InvalidAuthRequest reason="Missing client_id parameter." />;
  }

  const client = await getOAuthClient(clientId);
  if (!client) {
    return <InvalidAuthRequest reason={`Unknown OAuth client_id: "${clientId}".`} />;
  }
  if (!redirectUri || !matchRegisteredRedirectUri(redirectUri, client.redirect_uris)) {
    return (
      <InvalidAuthRequest reason="The redirect_uri does not match any registered callback URI for this client." />
    );
  }
  if (!codeChallenge || codeChallenge.length < 43 || codeChallengeMethod !== 'S256') {
    return (
      <InvalidAuthRequest reason="PKCE with code_challenge_method=S256 is required." />
    );
  }

  const user = await currentUser();
  markInstallAttempt(userId, 'oauth_pending');
  const githubAccount = user?.externalAccounts?.find(
    (a) => a.provider === 'github' || a.provider === 'oauth_github',
  );
  const userDisplay =
    githubAccount?.username
      ? `@${githubAccount.username}`
      : user?.fullName || user?.firstName || user?.username || userId;
  const userEmail = user?.primaryEmailAddress?.emailAddress ?? null;

  const scopes = parseRequestedScopes(scope);
  const requestedScopes: ConsentScopeItem[] = scopes.map((s) => ({
    scope:       s,
    label:       SCOPE_DESCRIPTIONS[s].label,
    description: SCOPE_DESCRIPTIONS[s].description,
  }));

  return (
    <OAuthConsentClient
      clientId={client.client_id}
      clientName={client.client_name}
      redirectUri={redirectUri}
      responseType={responseType}
      codeChallenge={codeChallenge}
      codeChallengeMethod={codeChallengeMethod}
      state={state}
      resource={resource}
      userDisplay={userDisplay}
      userEmail={userEmail}
      requestedScopes={requestedScopes}
    />
  );
}

