'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserButton, useUser } from '@clerk/nextjs';
import { useToken } from '@/lib/token-context';
import { MobileNav } from './MobileNav';

export function Topbar() {
  const { token, setToken, hasToken, tokenFromOAuth } = useToken();
  const { isSignedIn, user } = useUser();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft]     = useState('');
  const [search, setSearch]   = useState('');
  const [groqSet, setGroqSet] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setGroqSet(!!localStorage.getItem('reposoul:groq-api-key'));
  }, []);

  function handleSave() {
    setToken(draft.trim());
    setEditing(false);
    setDraft('');
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = search.trim();
    if (!q) return;
    if (/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(q)) {
      const [o, r] = q.split('/');
      router.push(`/investigate/${o}/${r}`);
    } else {
      router.push(`/discover?q=${encodeURIComponent(q)}`);
    }
    setSearch('');
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/98 backdrop-blur-sm flex items-center h-12 gap-3 px-4">
      {/* Mobile hamburger */}
      <MobileNav />

      {/* Global search */}
      <form onSubmit={handleSearch} className="flex-1 max-w-md">
        <div className="relative">
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted text-xs" aria-hidden>⚰</span>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Exhume a repository or search…"
            aria-label="Global repository search"
            className="w-full bg-elevated border border-border rounded pl-7 pr-3 py-1.5 text-xs text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors"
          />
        </div>
      </form>

      {/* Status dots */}
      <div className="hidden sm:flex items-center gap-3 text-xs" role="status" aria-label="Connection status">
        <div className="flex items-center gap-1.5" title={hasToken ? 'GitHub connected' : 'No GitHub token'}>
          <span className={`h-1.5 w-1.5 rounded-full ${hasToken ? 'bg-success' : 'bg-text-muted'}`} aria-hidden />
          <span className="text-text-muted" style={{ fontSize: '10px' }}>GitHub</span>
        </div>
        <div className="flex items-center gap-1.5" title={groqSet ? 'AI active (Groq)' : 'AI fallback mode'}>
          <span className={`h-1.5 w-1.5 rounded-full ${groqSet ? 'bg-primary animate-pulse' : 'bg-text-muted'}`} aria-hidden />
          <span className="text-text-muted" style={{ fontSize: '10px' }}>AI</span>
        </div>
      </div>

      {/* Auth / token controls */}
      <div className="flex items-center gap-2.5 shrink-0">
        {isSignedIn ? (
          /* ── Signed in via Clerk ── */
          <>
            {/* Show token badge — OAuth provides it automatically */}
            {tokenFromOAuth ? (
              <span
                className="hidden sm:flex items-center gap-1.5 text-xs px-2 py-1 rounded border"
                style={{ borderColor: 'rgba(101,163,13,0.4)', color: '#65A30D', backgroundColor: 'rgba(101,163,13,0.08)' }}
                title="GitHub token from OAuth — no manual setup needed"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>
                Connected
              </span>
            ) : (
              /* Signed in but no OAuth token (e.g. email sign-in) — show manual paste */
              !hasToken && (
                <button
                  onClick={() => { setEditing(true); setDraft(''); }}
                  className="hidden sm:flex items-center gap-1.5 text-xs px-2 py-1 rounded border border-border text-text-muted hover:text-text-primary hover:border-primary/40 transition-colors"
                  aria-label="Set GitHub token manually"
                >
                  Set token
                </button>
              )
            )}

            {/* Manual token editor (shown when editing) */}
            {editing && (
              <div className="flex items-center gap-1.5">
                <input
                  type="password"
                  autoFocus
                  placeholder="ghp_ or gho_…"
                  value={draft}
                  onChange={e => setDraft(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setEditing(false); }}
                  aria-label="GitHub personal access token"
                  className="bg-elevated border border-primary rounded px-2 py-1 text-xs text-text-primary w-36 focus:outline-none"
                />
                <button onClick={handleSave} className="text-xs text-primary hover:text-secondary transition-colors">Save</button>
                <button onClick={() => setEditing(false)} className="text-xs text-text-muted hover:text-text-primary">✕</button>
              </div>
            )}

            {/* Clerk UserButton — avatar, profile, sign out */}
            <UserButton
              appearance={{
                elements: {
                  avatarBox: 'w-7 h-7 rounded-full border border-border',
                },
              }}
            />
          </>
        ) : (
          /* ── Not signed in — show sign-in link ── */
          <Link
            href="/sign-in"
            className="text-xs px-3 py-1.5 rounded border border-border text-text-muted hover:text-primary hover:border-primary/40 transition-colors flex items-center gap-1.5"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
