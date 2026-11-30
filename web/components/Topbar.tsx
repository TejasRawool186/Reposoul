'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserButton, useUser } from '@clerk/nextjs';
import { Search, CheckCircle2, AlertCircle, Sparkles, Flame, Moon } from 'lucide-react';
import { useToken } from '@/lib/token-context';
import { parseOwnerRepo } from '@/lib/format';
import { useAtmosphere } from './AtmosphereProvider';
import { MobileNav } from './MobileNav';
import { triggerHaptic } from '@/lib/haptics';

export function Topbar() {
  const { setToken, hasToken, tokenFromOAuth } = useToken();
  const { isSignedIn } = useUser();
  const { effectivePreset, effectsEnabled } = useAtmosphere();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft]     = useState('');
  const [search, setSearch]   = useState('');
  const [groqSet, setGroqSet] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setGroqSet(!!localStorage.getItem('reposoul:groq-api-key'));
  }, []);

  function handleSave() {
    triggerHaptic('success');
    setToken(draft.trim());
    setEditing(false);
    setDraft('');
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = search.trim();
    if (!q) return;
    triggerHaptic('tap');
    const parsed = parseOwnerRepo(q);
    if (parsed) {
      router.push(`/investigate/${parsed.owner}/${parsed.repo}`);
    } else {
      router.push(`/discover?q=${encodeURIComponent(q)}`);
    }
    setSearch('');
  }

  const presetLabel = !effectsEnabled || effectivePreset === 'calm'
    ? 'Calm'
    : effectivePreset === 'nightmare'
      ? 'Nightmare'
      : 'Haunted';

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm flex items-center h-14 gap-3 px-4 sm:px-6">
      <MobileNav />

      {/* Global search */}
      <form onSubmit={handleSearch} className="flex-1 max-w-md">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Exhume owner/repo or search the graveyard…"
            aria-label="Global repository search"
            className="w-full bg-elevated border border-border rounded-md pl-8 pr-3 py-1.5 text-xs sm:text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors min-h-[38px]"
          />
        </div>
      </form>

      {/* Connection & Atmosphere indicators (icon + text, never color-only) */}
      <div className="hidden lg:flex items-center gap-2 text-xs" role="status" aria-label="System connection status">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium ${
            hasToken
              ? 'border-success/30 bg-success/10 text-success'
              : 'border-border bg-surface text-text-muted'
          }`}
          title={hasToken ? 'GitHub API authenticated (5,000 req/hr)' : 'Unauthenticated GitHub access (60 req/hr)'}
        >
          {hasToken ? <CheckCircle2 className="w-3 h-3" aria-hidden /> : <AlertCircle className="w-3 h-3" aria-hidden />}
          <span>{hasToken ? 'GitHub OK' : 'GitHub 60/hr'}</span>
        </span>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium ${
            groqSet
              ? 'border-primary/35 bg-primary/10 text-primary'
              : 'border-border bg-surface text-text-muted'
          }`}
          title={groqSet ? 'Groq AI query understanding active' : 'Deterministic fallback mode'}
        >
          <Sparkles className="w-3 h-3" aria-hidden />
          <span>{groqSet ? 'AI Active' : 'Deterministic'}</span>
        </span>

        <Link
          href="/settings#atmosphere"
          onClick={() => triggerHaptic('tap')}
          className="tactile-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-surface text-text-secondary hover:text-primary hover:border-primary/35 text-[11px]"
          title="Configure atmosphere preset in Control Room"
        >
          {presetLabel === 'Calm' ? (
            <Moon className="w-3 h-3 text-text-muted" aria-hidden />
          ) : (
            <Flame className="w-3 h-3 text-primary" aria-hidden />
          )}
          <span>{presetLabel}</span>
        </Link>
      </div>

      {/* Auth / token controls */}
      <div className="flex items-center gap-2.5 shrink-0">
        {isSignedIn ? (
          <>
            {tokenFromOAuth ? (
              <span
                className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-md border border-success/35 bg-success/10 text-success"
                title="GitHub token provided via Clerk OAuth"
              >
                <CheckCircle2 className="w-3 h-3" aria-hidden />
                OAuth
              </span>
            ) : (
              !hasToken && !editing && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    setEditing(true);
                    setDraft('');
                  }}
                  className="tactile-btn hidden sm:flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-border text-text-secondary hover:text-text-primary hover:border-primary/40 transition-colors min-h-[34px]"
                  aria-label="Set GitHub token manually"
                >
                  Set token
                </button>
              )
            )}

            {editing && (
              <div className="flex items-center gap-1.5">
                <input
                  type="password"
                  autoFocus
                  placeholder="ghp_ or gho_…"
                  value={draft}
                  onChange={e => setDraft(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleSave();
                    if (e.key === 'Escape') setEditing(false);
                  }}
                  aria-label="GitHub personal access token"
                  className="bg-elevated border border-primary rounded px-2.5 py-1 text-xs font-mono text-text-primary w-36 focus:outline-none min-h-[34px]"
                />
                <button
                  type="button"
                  onClick={handleSave}
                  className="tactile-btn text-xs text-primary hover:text-secondary px-2 py-1"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="text-xs text-text-muted hover:text-text-primary px-1"
                  aria-label="Cancel token entry"
                >
                  ✕
                </button>
              </div>
            )}

            <UserButton
              appearance={{
                elements: {
                  avatarBox: 'w-8 h-8 rounded-full border border-border',
                },
              }}
            />
          </>
        ) : (
          <Link
            href="/sign-in"
            onClick={() => triggerHaptic('tap')}
            className="tactile-btn text-xs px-3 py-1.5 rounded-md border border-border text-text-secondary hover:text-primary hover:border-primary/40 transition-colors flex items-center gap-1.5 min-h-[36px]"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
