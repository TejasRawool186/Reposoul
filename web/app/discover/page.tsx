'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { GraveyardCard } from '@/components/GraveyardCard';
import { useToken } from '@/lib/token-context';
import { aiSearch } from '@/lib/api';

const SUGGESTIONS = [
  'Abandoned Python machine learning libraries with 500+ stars',
  'Unmaintained TypeScript UI component libraries',
  'Dead Rust networking projects with active forks',
  'Old JavaScript animation libraries never updated',
  'Inactive Go web frameworks worth reviving',
  'Forgotten Java database connectors with security issues',
];

const RECENT_KEY = 'reposoul:recent-searches';

function getRecent(): string[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); } catch { return []; }
}
function saveRecent(q: string) {
  try {
    const ex = getRecent();
    localStorage.setItem(RECENT_KEY, JSON.stringify([q, ...ex.filter(x => x !== q)].slice(0, 6)));
  } catch {}
}

export default function GraveyardPage() {
  const { token } = useToken();
  const [query, setQuery]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [results, setResults]   = useState<any[]>([]);
  const [meta, setMeta]         = useState<any>(null);
  const [error, setError]       = useState('');
  const [searched, setSearched] = useState(false);
  const [recent, setRecent]     = useState<string[]>([]);
  const [saved, setSaved]       = useState<Record<string, string>>({});
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { setRecent(getRecent()); }, []);

  async function fetchSaved() {
    try {
      const res = await fetch('/api/saved-repos');
      const d = await res.json();
      const map: Record<string, string> = {};
      for (const e of d.repos ?? []) map[e.repository?.full_name] = e.id;
      setSaved(map);
    } catch {}
  }

  useEffect(() => { fetchSaved(); }, []);

  async function runSearch(q: string) {
    const trimmed = q.trim();
    if (!trimmed) return;
    setLoading(true); setError(''); setResults([]); setMeta(null); setSearched(true); setQuery(trimmed);
    saveRecent(trimmed);
    setRecent(getRecent());
    try {
      const groqKey = localStorage.getItem('reposoul:groq-api-key') ?? '';
      const data: any = await aiSearch({ query: trimmed, maxResults: 12, groqApiKey: groqKey || undefined }, token);
      setResults(data?.results ?? []);
      setMeta({ totalCandidates: data?.totalCandidates, executionTimeMs: data?.executionTimeMs, aiProvider: data?.aiProvider, intent: data?.intent });
    } catch (e: any) {
      setError(e.message || 'The graveyard search failed');
    } finally {
      setLoading(false);
    }
  }

  async function saveRepo(repo: any) {
    const res = await fetch('/api/saved-repos', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repository: repo }),
    });
    const d = await res.json();
    if (d.repo) setSaved(s => ({ ...s, [repo.full_name]: d.repo.id }));
  }

  async function unsaveRepo(fullName: string) {
    const id = saved[fullName];
    if (!id) return;
    await fetch(`/api/saved-repos?id=${id}`, { method: 'DELETE' });
    setSaved(s => { const n = { ...s }; delete n[fullName]; return n; });
  }

  function handleToggleSave(repo: any) {
    if (saved[repo.full_name]) unsaveRepo(repo.full_name);
    else saveRepo(repo);
  }

  function handleSubmit(e: React.FormEvent) { e.preventDefault(); runSearch(query); }
  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); runSearch(query); }
  }

  const groqAvailable = typeof window !== 'undefined' && !!localStorage.getItem('reposoul:groq-api-key');

  return (
    <div className="flex flex-col gap-8 animate-fade-in">

      {/* Page heading */}
      <div>
        <h1 className="font-display text-5xl text-text-primary leading-none" style={{ letterSpacing: '-0.02em' }}>
          The Graveyard
        </h1>
        <p className="text-text-muted text-sm mt-1.5 leading-relaxed" style={{ fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          Discover abandoned repositories — give them a second life
        </p>
      </div>

      {/* Search */}
      <section className="bg-surface border border-border rounded-lg p-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="text-text-muted uppercase tracking-widest" style={{ fontSize: '9px' }}>
            Exhume by natural language
          </label>
          <textarea
            ref={textareaRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="e.g. Abandoned Python ML libraries with 500+ stars not updated in 2 years"
            rows={3}
            className="w-full bg-elevated border border-border rounded px-4 py-3 text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors resize-none leading-relaxed"
          />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${groqAvailable ? 'bg-primary animate-pulse' : 'bg-text-muted'}`} />
              <span className="text-text-muted" style={{ fontSize: '10px' }}>
                {groqAvailable
                ? 'Groq AI query understanding active (openai/gpt-oss-20b) · Deterministic embeddings'
                : 'No Groq key — deterministic fallback active · Add Groq key in Settings for AI query understanding'
              }
              </span>
            </div>
            <Button type="submit" loading={loading} disabled={!query.trim()}>
              Dig
            </Button>
          </div>
        </form>
      </section>

      {/* Suggestions / recent */}
      {!searched && (
        <div className="flex flex-col gap-5">
          <div>
            <div className="text-text-muted uppercase tracking-widest mb-2.5" style={{ fontSize: '9px' }}>
              Suggested excavations
            </div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map(s => (
                <button key={s} onClick={() => runSearch(s)}
                  className="text-xs px-3 py-1.5 rounded-pill border border-border bg-surface hover:border-primary/40 hover:text-primary text-text-muted transition-colors">
                  {s}
                </button>
              ))}
            </div>
          </div>
          {recent.length > 0 && (
            <div>
              <div className="text-text-muted uppercase tracking-widest mb-2" style={{ fontSize: '9px' }}>
                Recent digs
              </div>
              <div className="flex flex-col gap-1">
                {recent.map(s => (
                  <button key={s} onClick={() => runSearch(s)}
                    className="text-left text-xs text-text-muted hover:text-primary transition-colors flex items-center gap-2">
                    <span className="opacity-50">↩</span> {s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-16">
          <div className="flex flex-col items-center gap-3">
            <Spinner size="lg" />
            <p className="text-text-muted text-xs uppercase tracking-widest">Disturbing the graveyard…</p>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-error/10 border border-error/30 rounded px-4 py-3 text-sm text-error">{error}</div>
      )}

      {/* Meta bar */}
      {!loading && meta && results.length > 0 && (
        <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted border-b border-border pb-3">
          <span>{results.length} souls disturbed from {meta.totalCandidates} candidates</span>
          {meta.executionTimeMs && <span>{(meta.executionTimeMs / 1000).toFixed(1)}s</span>}
          {meta.aiProvider && (
            <span className={`flex items-center gap-1.5 ${meta.aiProvider === 'groq' ? 'text-primary' : 'text-text-muted'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${meta.aiProvider === 'groq' ? 'bg-primary' : 'bg-text-muted'}`} />
              {meta.aiProvider === 'groq' ? 'Groq AI query understanding' : 'Deterministic fallback'}
            </span>
          )}
          <span className="flex items-center gap-1.5 text-text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-text-muted" />
            Deterministic embeddings
          </span>
          {meta.intent?.languages?.length > 0 && (
            <span className="bg-elevated border border-border rounded-pill px-2 py-0.5">
              {meta.intent.languages.join(', ')}
            </span>
          )}
        </div>
      )}

      {/* Soul guide during search */}
      {!loading && searched && results.length > 0 && (
        <div className="flex items-start gap-2.5 bg-surface border border-border/50 rounded px-3 py-2">
          <span className="text-sm animate-soul-bob shrink-0" aria-hidden>👁</span>
          <p className="text-text-muted text-xs leading-relaxed">
            Something is stirring in the graveyard. {results.length} abandoned projects found — select one to begin the autopsy.
          </p>
        </div>
      )}

      {/* Tombstone grid */}
      {!loading && results.length > 0 && (
        <div className="grid gap-x-6 gap-y-14 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          {results.map((item: any, i: number) => {
            const repo = item.repository ?? item;
            return (
              <div key={repo.id ?? repo.full_name} className="flex flex-col gap-2">
                <GraveyardCard
                  repo={repo}
                  index={i}
                  isSaved={!!saved[repo.full_name]}
                  onSave={handleToggleSave}
                />
                {item.matchReason && (
                  <p className="text-text-muted leading-relaxed px-1" style={{ fontSize: '10px' }}>
                    {item.matchReason}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Empty */}
      {!loading && searched && results.length === 0 && !error && (
        <div className="text-center py-16">
          <div className="text-5xl mb-4 opacity-20" aria-hidden>🪦</div>
          <p className="font-display text-xl text-text-muted">The graveyard is empty</p>
          <p className="text-text-muted text-sm mt-1">Try a different query or fewer constraints</p>
        </div>
      )}
    </div>
  );
}
