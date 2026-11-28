'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { GraveyardCard } from '@/components/GraveyardCard';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useToken } from '@/lib/token-context';

export default function CryptPage() {
  const { token, hasToken } = useToken();
  const [quickRepo, setQuickRepo] = useState('');
  const [savedRepos, setSavedRepos] = useState<any[]>([]);
  const [recentWorkspaces, setRecentWorkspaces] = useState<any[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(true);

  const fetchData = useCallback(async () => {
    setLoadingSaved(true);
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
        setRecentWorkspaces((d.workspaces ?? []).slice(0, 3));
      }
    } finally {
      setLoadingSaved(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function unsave(id: string) {
    await fetch(`/api/saved-repos?id=${id}`, { method: 'DELETE' });
    setSavedRepos(r => r.filter(x => x.id !== id));
  }

  function handleQuick(e: React.FormEvent) {
    e.preventDefault();
    const q = quickRepo.trim();
    if (!q) return;
    const ghUrl = q.match(/(?:https?:\/\/)?github\.com\/([^/\s]+\/[^/\s]+)/i);
    const repo = ghUrl ? ghUrl[1] : q;
    if (repo.includes('/')) {
      const [o, r] = repo.split('/');
      window.location.href = `/investigate/${o}/${r}`;
    }
  }

  return (
    <div className="flex flex-col gap-10 animate-fade-in">

      {/* Page heading */}
      <section className="pt-2 pb-0">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="font-display text-5xl text-text-primary leading-none" style={{ letterSpacing: '-0.02em' }}>
              The Crypt
            </h1>
            <p className="text-text-muted text-sm mt-2 leading-relaxed" style={{ fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              Open Source Resurrection Workbench
            </p>
          </div>
          {!hasToken && (
            <div className="bg-warning/10 border border-warning/30 rounded px-3 py-2 text-xs text-warning max-w-xs">
              No GitHub token set.{' '}
              <Link href="/setup" className="underline hover:text-text-primary transition-colors">
                Complete setup
              </Link>{' '}
              to avoid rate limits.
            </div>
          )}
        </div>
      </section>

      {/* Quick exhume */}
      <section className="bg-surface border border-border rounded-lg p-5">
        <div className="text-text-muted text-xs uppercase tracking-widest mb-3" style={{ fontSize: '10px' }}>
          Quick Exhume
        </div>
        <form onSubmit={handleQuick} className="flex gap-2">
          <input
            type="text"
            value={quickRepo}
            onChange={e => setQuickRepo(e.target.value)}
            placeholder="owner/repo or https://github.com/owner/repo"
            className="flex-1 bg-elevated border border-border rounded px-3 py-2 text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors font-mono"
          />
          <Button type="submit" disabled={!quickRepo.trim()}>Investigate</Button>
        </form>
        <p className="text-text-muted mt-2" style={{ fontSize: '10px' }}>
          Or{' '}
          <Link href="/discover" className="text-primary hover:underline">
            search the graveyard
          </Link>{' '}
          with natural language.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">

        {/* Active workspaces */}
        <section className="lg:col-span-1 bg-surface border border-border rounded-lg p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm text-text-primary">Resurrection Chambers</h2>
            <Link href="/workspaces" className="text-primary text-xs hover:underline">All →</Link>
          </div>
          {recentWorkspaces.length === 0 ? (
            <div className="text-center py-8 text-text-muted">
              <div className="text-3xl mb-2 opacity-30" aria-hidden>🔮</div>
              <p className="text-xs">No active workspaces.</p>
              <p className="text-xs mt-1">
                Run{' '}
                <code className="bg-elevated px-1 rounded font-mono text-text-secondary">
                  reposoul workspace owner/repo
                </code>
              </p>
            </div>
          ) : (
            recentWorkspaces.map(ws => (
              <Link
                key={ws.id}
                href={`/workspaces/${ws.id}`}
                className="flex items-start gap-2.5 p-2.5 rounded bg-elevated border border-border hover:border-primary/30 transition-colors group"
              >
                <span
                  className={`mt-0.5 h-2 w-2 rounded-full flex-shrink-0 ${
                    ws.status === 'ready' ? 'bg-success' :
                    ws.status === 'missing' ? 'bg-text-muted' : 'bg-error'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-text-primary group-hover:text-primary transition-colors truncate">
                    {ws.repository}
                  </p>
                  <p className="text-text-muted truncate font-mono" style={{ fontSize: '10px' }}>
                    {ws.workspacePath?.split(/[\\/]/).pop()}
                  </p>
                </div>
              </Link>
            ))
          )}
        </section>

        {/* Quick navigation */}
        <section className="lg:col-span-2 grid grid-cols-2 gap-3 content-start">
          {[
            { href: '/discover',   icon: '🪦', label: 'The Graveyard',    desc: 'Search abandoned repositories' },
            { href: '/workspaces', icon: '🔮', label: 'Workspaces',        desc: 'Manage resurrection chambers' },
            { href: '/setup',      icon: '📜', label: 'The Ritual',        desc: 'Configure REPOSOUL' },
            { href: '/settings',   icon: '⚙', label: 'Control Room',      desc: 'Tokens and preferences' },
          ].map(item => (
            <Link
              key={item.href}
              href={item.href}
              className="bg-surface border border-border rounded-lg p-4 flex flex-col gap-2 hover:border-primary/30 hover:bg-elevated transition-all group"
            >
              <span className="text-2xl" aria-hidden>{item.icon}</span>
              <div>
                <p className="font-display text-sm text-text-primary group-hover:text-primary transition-colors">
                  {item.label}
                </p>
                <p className="text-text-muted mt-0.5" style={{ fontSize: '11px' }}>{item.desc}</p>
              </div>
            </Link>
          ))}
        </section>
      </div>

      {/* Preserved souls */}
      {(loadingSaved || savedRepos.length > 0) && (
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-xl text-text-primary">Preserved Souls</h2>
            <span className="text-text-muted text-xs">{savedRepos.length} preserved</span>
          </div>

          {loadingSaved ? (
            <div className="flex justify-center py-8"><Spinner /></div>
          ) : (
            <div className="grid gap-x-6 gap-y-14 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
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

      {/* Soul Guide hint */}
      <div className="flex items-start gap-3 bg-surface border border-border/50 rounded-lg px-4 py-3">
        <span className="text-lg animate-soul-bob shrink-0" aria-hidden>👁</span>
        <p className="text-text-muted text-xs leading-relaxed">
          <span className="font-display text-text-secondary text-sm block mb-0.5">Soul Guide</span>
          {savedRepos.length === 0 && recentWorkspaces.length === 0
            ? 'The graveyard is quiet. Search for abandoned repositories to begin the resurrection ritual.'
            : recentWorkspaces.length > 0
              ? 'A workspace is open. The resurrection ritual has begun.'
              : 'You have preserved souls. Open one to investigate or generate a revival blueprint.'}
        </p>
      </div>
    </div>
  );
}
