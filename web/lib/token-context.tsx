'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useSession } from '@clerk/nextjs';

interface TokenContextValue {
  token: string;
  setToken: (t: string) => void;
  hasToken: boolean;
  /** true when the token came from Clerk GitHub OAuth (not manually pasted) */
  tokenFromOAuth: boolean;
}

const TokenContext = createContext<TokenContextValue>({
  token: '',
  setToken: () => {},
  hasToken: false,
  tokenFromOAuth: false,
});

/**
 * TokenProvider
 *
 * Token priority:
 *   1. GitHub OAuth access token from Clerk session (automatic, preferred)
 *   2. Manually pasted token stored in sessionStorage (fallback for non-OAuth sign-in)
 *
 * The Clerk OAuth token is read from the session's `externalAccounts` for
 * the GitHub provider. It is never stored server-side or logged.
 */
export function TokenProvider({ children }: { children: React.ReactNode }) {
  const { session, isLoaded } = useSession();
  const [manualToken, setManualToken] = useState('');
  const [oauthToken, setOauthToken]   = useState('');

  // Load manual token from sessionStorage on mount
  useEffect(() => {
    const stored = sessionStorage.getItem('reposoul_github_token') ?? '';
    setManualToken(stored);
  }, []);

  // Extract GitHub OAuth token from Clerk session when available
  useEffect(() => {
    if (!isLoaded || !session) {
      setOauthToken('');
      return;
    }

    async function fetchOAuthToken() {
      try {
        // Get the GitHub OAuth token from the Clerk session
        const tokenResult = await session!.getToken({ template: 'github-oauth' }).catch(() => null);
        if (tokenResult) {
          setOauthToken(tokenResult);
          return;
        }

        // Fallback: check externalAccounts for GitHub provider token
        const githubAccount = session!.user?.externalAccounts?.find(
          (a: any) => a.provider === 'github' || a.provider === 'oauth_github'
        );
        if (githubAccount?.publicMetadata?.accessToken) {
          setOauthToken(githubAccount.publicMetadata.accessToken as string);
        }
      } catch {
        // OAuth token unavailable — fall back to manual token
        setOauthToken('');
      }
    }

    fetchOAuthToken();
  }, [session, isLoaded]);

  // The active token: OAuth takes priority over manual
  const token = oauthToken || manualToken;
  const tokenFromOAuth = oauthToken.length > 0;

  const setToken = (t: string) => {
    setManualToken(t);
    if (t) {
      sessionStorage.setItem('reposoul_github_token', t);
    } else {
      sessionStorage.removeItem('reposoul_github_token');
    }
  };

  return (
    <TokenContext.Provider value={{ token, setToken, hasToken: token.length > 0, tokenFromOAuth }}>
      {children}
    </TokenContext.Provider>
  );
}

export function useToken() {
  return useContext(TokenContext);
}
