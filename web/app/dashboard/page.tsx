'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Compass,
  TerminalSquare,
  ScrollText,
  SlidersHorizontal,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { GraveyardCard } from '@/components/GraveyardCard';
import { SoulMascot } from '@/components/SoulMascot';
import { SoulGuide } from '@/components/SoulGuide';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PageEnter } from '@/components/MotionPrimitives';
import { useToken } from '@/lib/token-context';
import { parseOwnerRepo } from '@/lib/format';
import { triggerHaptic } from '@/lib/haptics';
import { normalizeWorkspace } from '@/lib/workspace-normalize';

export default function CryptPage() {
  const router = useRouter();
  const { hasToken, tokenFromOAuth } = useToken();

  const [quickRepo, setQuickRepo] = useState('');

  // Upsert profile row in Supabase on first dashboard visit after sign-in.
  // Safe to call every time — the endpoint is idempotent.
  useEffect(() => {
    fetch('/api/profile', { method: 'POST' }).catch(() => {
      // Profile upsert is best-effort — do not block the dashboard on failure.
    });
  }, []);
  const [quickError, setQuickError] = useState('');
  const [savedRepos, setSavedRepos] = useState<any[]>([]);
  const [recentWorkspaces, setRecentWorkspaces] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [groqSet, setGroqSet] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setFetchError('');
    try {
      const [savedRes, wsRes] = await Promise.allSettled([
        fetch('/api/saved-repos'),
        fetch('/api/workspaces'),
      ]);
      if (savedRes.status === 'fulfilled' && savedRes.value.ok) {
        const d = await savedRes.value.json();
        setSavedRepos((d.repos ?? []).slice(0, 6));
      }
      if (wsRes.status === 'fulfilled' && wsRes.value.ok) {
        const d = await wsRes.value.json();
        setRecentWorkspaces((d.workspaces ?? []).slice(0, 4).map(normalizeWorkspace));
      }
    } catch (e: any) {
      setFetchError(e?.message ?? 'Failed to load dashboard state');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setGroqSet(!!localStorage.getItem('reposoul:groq-api-key'));
    fetchData();
  }, [fetchData]);

  async function unsave(id: string) {
    await fetch(`/api/saved-repos?id=${id}`, { method: 'DELETE' });
    setSavedRepos(r => r.filter(x => x.id !== id));
  }

  function handleQuick(e: React.FormEvent) {
    e.preventDefault();
    setQuickError('');
    const parsed = parseOwnerRepo(quickRepo);
    if (!parsed) {
      triggerHaptic('warning');
      setQuickError('Enter a valid owner/repo slug or GitHub URL (e.g. facebook/flux or https://github.com/owner/repo).');
      return;
    }
    triggerHaptic('tap');
    router.push(`/investigate/${parsed.owner}/${parsed.repo}`);
  }

  const isQuiet = !loading && savedRepos.length === 0 && recentWorkspaces.length === 0;

  return (
    <PageEnter className="flex flex-col gap-8">
      {/* Header with Soul Idle / Sleeping */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-5 pt-1">
        <div className="flex items-center gap-4">
          <SoulMascot
            state={isQuiet ? 'sleeping' : 'idle'}
            size="md"
            priority
          />
          <div>
            <p className="section-label">Open Source Resurrection Workbench</p>
            <h1 className="page-title text-4xl sm:text-5xl mt-1">The Crypt</h1>
          </div>
        </div>

        {/* Status pills (never color-only) */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium ${
              hasToken
                ? 'bg-success/10 border-success/30 text-success'
                : 'bg-warning/10 border-warning/35 text-warning'
            }`}
          >
            {hasToken ? <CheckCircle2 className="w-3.5 h-3.5" aria-hidden /> : <AlertTriangle className="w-3.5 h-3.5" aria-hidden />}
            <span>{hasToken ? (tokenFromOAuth ? 'GitHub OAuth Connected' : 'GitHub Token Ready') : 'GitHub Unauthenticated (60/hr)'}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium ${
              groqSet
                ? 'bg-primary/10 border-primary/35 text-primary'
                : 'bg-surface border-border text-text-secondary'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden />
            <span>{groqSet ? 'Groq AI Ready' : 'Deterministic Search'}</span>
          </span>
        </div>
      </section>

      {/* Token configuration warning */}
      {!hasToken && (
        <div
          role="status"
          className="bg-warning/10 border border-warning/35 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-warning">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
            <span>
              No GitHub token configured. You are limited to 60 API requests/hour and private or deep dependency checks may be throttled.
            </span>
          </div>
          <Link href="/setup" className="shrink-0">
            <Button size="sm" variant="secondary">Configure in The Ritual</Button>
          </Link>
        </div>
      )}

      {fetchError && (
        <ErrorBanner
          title="Could not load Crypt status"
          error={fetchError}
          onRetry={fetchData}
        />
      )}

      {/* Quick Exhume */}
      <section className="bg-surface border border-border rounded-lg p-5">
        <label htmlFor="quick-exhume-input" className="section-label block mb-2.5">
          Quick Exhume — Direct Autopsy
        </label>
        <form onSubmit={handleQuick} className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="quick-exhume-input"
            type="text"
            value={quickRepo}
            onChange={e => {
              setQuickRepo(e.target.value);
              if (quickError) setQuickError('');
            }}
            placeholder="owner/repo or https://github.com/owner/repo"
            className="flex-1 bg-elevated border border-border rounded-lg px-3.5 py-2.5 text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors font-mono min-h-[42px]"
          />
          <Button type="submit" disabled={!quickRepo.trim()}>
            <span>Investigate</span>
            <ArrowRight className="w-4 h-4" aria-hidden />
          </Button>
        </form>
        {quickError ? (
          <p className="text-xs text-error mt-2">{quickError}</p>
        ) : (
          <p className="text-xs text-text-muted mt-2">
            Have an idea instead of a repo name?{' '}
            <Link href="/discover" className="text-primary hover:underline">
              Search The Graveyard with natural language
            </Link>
            .
          </p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Resurrection Chambers */}
        <section className="lg:col-span-1 bg-surface border border-border rounded-lg p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg text-text-primary">Resurrection Chambers</h2>
            <Link href="/workspaces" className="text-primary text-xs hover:underline font-medium">
              All chambers →
            </Link>
          </div>

          {loading ? (
            <div className="flex justify-center py-8"><Spinner /></div>
          ) : recentWorkspaces.length === 0 ? (
            <div className="text-center py-6 px-3 flex flex-col items-center gap-3 border border-dashed border-border rounded-lg">
              <SoulMascot state="sleeping" size="sm" />
              <div>
                <p className="text-xs font-medium text-text-secondary">No active workspaces</p>
                <p className="text-xs text-text-muted mt-1">
                  Run{' '}
                  <code className="bg-elevated px-1.5 py-0.5 rounded font-mono text-text-secondary">
                    reposoul workspace owner/repo
                  </code>{' '}
                  or create one from a Blueprint.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {recentWorkspaces.map(ws => (
                <Link
                  key={ws.id}
                  href={`/workspaces/${ws.id}`}
                  onClick={() => triggerHaptic('card')}
                  className="tactile-card flex items-start gap-2.5 p-3 rounded-md bg-elevated border border-border group"
                >
                  <span
                    className={`mt-1.5 h-2 w-2 rounded-full flex-shrink-0 ${
                      ws.status === 'ready'
                        ? 'bg-success'
                        : ws.status === 'missing'
                          ? 'bg-text-muted'
                          : 'bg-error'
                    }`}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-text-primary group-hover:text-primary transition-colors truncate">
                        {ws.repository}
                      </p>
                      <span className="text-[10px] font-mono uppercase text-text-muted shrink-0">
                        {ws.status}
                      </span>
                    </div>
                    <p className="text-text-muted truncate font-mono text-[11px] mt-0.5">
                      {ws.workspacePath?.split(/[\\/]/).pop()}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Shortcut cards */}
        <section className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3.5 content-start">
          {[
            { href: '/discover',   Icon: Compass,           label: 'The Graveyard',   desc: 'Natural-language search for abandoned GitHub projects' },
            { href: '/workspaces', Icon: TerminalSquare,    label: 'Workspaces',      desc: 'Clone status, git diffs, live SSE events & Kiro IDE' },
            { href: '/setup',      Icon: ScrollText,        label: 'The Ritual',      desc: 'Guided setup for Node, Git, tokens & MCP tools' },
            { href: '/settings',   Icon: SlidersHorizontal, label: 'Control Room',    desc: 'Credentials, Atmosphere presets, motion & haptics' },
          ].map(({ href, Icon, label, desc }) => (
            <Link
              key={href}
              href={href}
              onClick={() => triggerHaptic('card')}
              className="tactile-card bg-surface border border-border rounded-lg p-5 flex items-start gap-3.5 group"
            >
              <div className="w-10 h-10 rounded-lg bg-elevated border border-border flex items-center justify-center text-primary shrink-0 group-hover:border-primary/40 transition-colors">
                <Icon className="w-5 h-5" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="font-display text-base text-text-primary group-hover:text-primary transition-colors">
                  {label}
                </p>
                <p className="text-text-secondary text-xs mt-1 leading-relaxed">{desc}</p>
              </div>
            </Link>
          ))}
        </section>
      </div>

      {/* Preserved souls */}
      {(loading || savedRepos.length > 0) && (
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-2xl text-text-primary">Preserved Souls</h2>
            <Link href="/saved" className="text-xs text-primary hover:underline font-medium">
              View all ({savedRepos.length}) →
            </Link>
          </div>
          {loading ? (
            <div className="flex justify-center py-8"><Spinner /></div>
          ) : (
            <div className="grid gap-x-6 gap-y-14 grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {savedRepos.map((entry: any, i: number) => (
                <GraveyardCard
                  key={entry.id}
                  repo={entry.repository}
                  index={i}
                  isSaved
                  onSave={() => unsave(entry.id)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Soul Guide activity panel */}
      <SoulGuide
        hasToken={hasToken}
        hasWorkspaces={recentWorkspaces.length > 0}
        hasSavedRepos={savedRepos.length > 0}
        hasError={!!fetchError}
      />
    </PageEnter>
  );
}
