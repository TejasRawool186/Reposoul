'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Search, Sparkles, ArrowUpDown, Filter, History } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { GraveyardCard } from '@/components/GraveyardCard';
import { SoulMascot } from '@/components/SoulMascot';
import { PageEnter } from '@/components/MotionPrimitives';
import { useToken } from '@/lib/token-context';
import { aiSearch } from '@/lib/api';
import { triggerHaptic } from '@/lib/haptics';

const SUGGESTIONS = [
  'Abandoned Python machine learning libraries with 500+ stars',
  'Unmaintained TypeScript UI component libraries',
  'Dead Rust networking projects with active forks',
  'Old JavaScript animation libraries never updated',
  'Inactive Go web frameworks worth reviving',
  'Forgotten Java database connectors with security issues',
];

const RECENT_KEY = 'reposoul:recent-searches';
type SortBy = 'relevance' | 'stars' | 'forks' | 'oldest';

function getRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
  } catch {
    return [];
  }
}
function saveRecent(q: string) {
  try {
    const ex = getRecent();
    localStorage.setItem(RECENT_KEY, JSON.stringify([q, ...ex.filter(x => x !== q)].slice(0, 6)));
  } catch {}
}

export default function GraveyardPage() {
  const { token } = useToken();
  const [query, setQuery]         = useState('');
  const [loading, setLoading]     = useState(false);
  const [results, setResults]     = useState<any[]>([]);
  const [meta, setMeta]           = useState<any>(null);
  const [error, setError]         = useState('');
  const [searched, setSearched]   = useState(false);
  const [recent, setRecent]       = useState<string[]>([]);
  const [saved, setSaved]         = useState<Record<string, string>>({});
  const [groqAvailable, setGroqAvailable] = useState(false);

  const [sortBy, setSortBy]       = useState<SortBy>('relevance');
  const [langFilter, setLangFilter] = useState<string>('all');
  const [hideArchived, setHideArchived] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setRecent(getRecent());
    setGroqAvailable(!!localStorage.getItem('reposoul:groq-api-key'));
    const params = new URLSearchParams(window.location.search);
    const initialQ = params.get('q');
    if (initialQ) {
      setQuery(initialQ);
      runSearch(initialQ);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchSaved() {
    try {
      const res = await fetch('/api/saved-repos');
      const d = await res.json();
      const map: Record<string, string> = {};
      for (const e of d.repos ?? []) map[e.repository?.full_name] = e.id;
      setSaved(map);
    } catch {}
  }

  useEffect(() => {
    fetchSaved();
  }, []);

  async function runSearch(q: string) {
    const trimmed = q.trim();
    if (!trimmed) return;
    triggerHaptic('tap');
    setLoading(true);
    setError('');
    setResults([]);
    setMeta(null);
    setSearched(true);
    setQuery(trimmed);
    setLangFilter('all');
    saveRecent(trimmed);
    setRecent(getRecent());

    try {
      const groqKey = localStorage.getItem('reposoul:groq-api-key') ?? '';
      const data: any = await aiSearch(
        { query: trimmed, maxResults: 12, groqApiKey: groqKey || undefined },
        token,
      );
      setResults(data?.results ?? []);
      setMeta({
        totalCandidates: data?.totalCandidates,
        executionTimeMs: data?.executionTimeMs,
        aiProvider: data?.aiProvider,
        intent: data?.intent,
      });
      triggerHaptic('success');
    } catch (e: any) {
      triggerHaptic('error');
      setError(e.message || 'The graveyard search failed');
    } finally {
      setLoading(false);
    }
  }

  async function saveRepo(repo: any) {
    const res = await fetch('/api/saved-repos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repository: repo }),
    });
    const d = await res.json();
    if (d.repo) setSaved(s => ({ ...s, [repo.full_name]: d.repo.id }));
  }

  async function unsaveRepo(fullName: string) {
    const id = saved[fullName];
    if (!id) return;
    await fetch(`/api/saved-repos?id=${id}`, { method: 'DELETE' });
    setSaved(s => {
      const n = { ...s };
      delete n[fullName];
      return n;
    });
  }

  function handleToggleSave(repo: any) {
    if (saved[repo.full_name]) unsaveRepo(repo.full_name);
    else saveRepo(repo);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runSearch(query);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      runSearch(query);
    }
  }

  const availableLanguages = useMemo(() => {
    const set = new Set<string>();
    for (const item of results) {
      const repo = item.repository ?? item;
      if (repo.language) set.add(repo.language);
    }
    return Array.from(set).sort();
  }, [results]);

  const filteredResults = useMemo(() => {
    let list = results.filter(item => {
      const repo = item.repository ?? item;
      if (hideArchived && repo.archived) return false;
      if (langFilter !== 'all' && repo.language !== langFilter) return false;
      return true;
    });

    if (sortBy === 'stars') {
      list = [...list].sort((a, b) => ((b.repository ?? b).stargazers_count ?? 0) - ((a.repository ?? a).stargazers_count ?? 0));
    } else if (sortBy === 'forks') {
      list = [...list].sort((a, b) => ((b.repository ?? b).forks_count ?? 0) - ((a.repository ?? a).forks_count ?? 0));
    } else if (sortBy === 'oldest') {
      list = [...list].sort(
        (a, b) =>
          new Date((a.repository ?? a).pushed_at ?? 0).getTime() -
          new Date((b.repository ?? b).pushed_at ?? 0).getTime(),
      );
    }
    return list;
  }, [results, sortBy, langFilter, hideArchived]);

  return (
    <PageEnter className="flex flex-col gap-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <SoulMascot state="detective" size="md" priority />
          <div>
            <p className="section-label">Discovery Engine</p>
            <h1 className="page-title text-4xl sm:text-5xl mt-1">The Graveyard</h1>
            <p className="text-text-secondary text-xs sm:text-sm mt-1">
              Discover abandoned repositories by natural language and technical signals.
            </p>
          </div>
        </div>
      </div>

      {/* Natural language search */}
      <section className="bg-surface border border-border rounded-lg p-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="graveyard-query" className="section-label">
            Exhume by natural language
          </label>
          <textarea
            id="graveyard-query"
            ref={textareaRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="e.g. Abandoned Python ML libraries with 500+ stars not updated in 2 years"
            rows={3}
            className="w-full bg-elevated border border-border rounded-lg px-4 py-3 text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors resize-none leading-relaxed"
          />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <Sparkles
                className={`w-3.5 h-3.5 shrink-0 ${groqAvailable ? 'text-primary' : 'text-text-muted'}`}
                aria-hidden
              />
              <span className="text-text-secondary">
                {groqAvailable
                  ? 'Groq AI query understanding active · Deterministic embeddings'
                  : 'Deterministic fallback search active · Optional Groq key adds AI intent parsing'}
              </span>
            </div>
            <Button type="submit" loading={loading} disabled={!query.trim()}>
              <Search className="w-4 h-4" aria-hidden />
              <span>Dig Graveyard</span>
            </Button>
          </div>
        </form>
      </section>

      {/* Suggestions / recent */}
      {!searched && (
        <div className="flex flex-col gap-6">
          <div>
            <div className="section-label mb-2.5">Suggested excavations</div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => runSearch(s)}
                  className="tactile-btn text-xs px-3.5 py-2 rounded-pill border border-border bg-surface hover:border-primary/40 hover:text-primary text-text-secondary transition-colors text-left"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          {recent.length > 0 && (
            <div>
              <div className="section-label mb-2.5 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" aria-hidden />
                <span>Recent digs</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {recent.map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => runSearch(s)}
                    className="tactile-btn text-left text-xs text-text-secondary hover:text-primary transition-colors flex items-center gap-2 py-1"
                  >
                    <span className="text-text-muted font-mono">↩</span>
                    <span>{s}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="bg-surface border border-border rounded-lg py-14 px-6 flex flex-col items-center gap-4 text-center">
          <SoulMascot
            state="detective"
            size="lg"
            priority
            label="Searching The Graveyard"
            message="Parsing query intent, scanning GitHub candidates, and ranking abandonment signals…"
          />
        </div>
      )}

      {/* Error */}
      {error && (
        <ErrorBanner
          title="Graveyard search failed"
          error={error}
          likelyCause="GitHub API rate limit reached, missing/invalid token, or network failure."
          onRetry={() => runSearch(query)}
        />
      )}

      {/* Meta & Sort/Filter Toolbar */}
      {!loading && meta && results.length > 0 && (
        <div className="flex flex-col gap-3 border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-secondary">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-medium text-text-primary">
                Showing {filteredResults.length} of {results.length} results
                {meta.totalCandidates ? ` (${meta.totalCandidates} candidates scanned)` : ''}
              </span>
              {meta.executionTimeMs && (
                <span className="font-mono text-text-muted">
                  {(meta.executionTimeMs / 1000).toFixed(2)}s
                </span>
              )}
              {meta.aiProvider && (
                <span className="px-2 py-0.5 rounded bg-elevated border border-border text-text-secondary">
                  {meta.aiProvider === 'groq' ? 'Groq AI + Embeddings' : 'Deterministic Parser'}
                </span>
              )}
            </div>

            {/* Sort controls */}
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="sort-select" className="inline-flex items-center gap-1 text-text-muted">
                <ArrowUpDown className="w-3.5 h-3.5" aria-hidden />
                <span>Sort:</span>
              </label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={e => setSortBy(e.target.value as SortBy)}
                className="bg-elevated border border-border rounded px-2.5 py-1 text-xs text-text-primary focus:outline-none focus:border-primary"
              >
                <option value="relevance">Relevance</option>
                <option value="stars">Most Stars</option>
                <option value="forks">Most Forks</option>
                <option value="oldest">Oldest Commit</option>
              </select>

              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-border bg-elevated cursor-pointer text-xs text-text-secondary">
                <input
                  type="checkbox"
                  checked={hideArchived}
                  onChange={e => setHideArchived(e.target.checked)}
                  className="accent-primary"
                />
                <span>Hide archived</span>
              </label>
            </div>
          </div>

          {availableLanguages.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <Filter className="w-3.5 h-3.5 text-text-muted mr-1" aria-hidden />
              <button
                type="button"
                onClick={() => setLangFilter('all')}
                className={`px-2.5 py-1 rounded-pill border transition-colors ${
                  langFilter === 'all'
                    ? 'border-primary bg-primary/15 text-primary font-medium'
                    : 'border-border bg-surface text-text-muted hover:text-text-primary'
                }`}
              >
                All languages
              </button>
              {availableLanguages.map(lang => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLangFilter(lang)}
                  className={`px-2.5 py-1 rounded-pill border transition-colors ${
                    langFilter === lang
                      ? 'border-primary bg-primary/15 text-primary font-medium'
                      : 'border-border bg-surface text-text-muted hover:text-text-primary'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tombstone grid */}
      {!loading && filteredResults.length > 0 && (
        <div className="grid gap-x-6 gap-y-14 grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 pt-2">
          {filteredResults.map((item: any, i: number) => {
            const repo = item.repository ?? item;
            return (
              <div key={repo.id ?? repo.full_name} className="flex flex-col gap-2.5">
                <GraveyardCard
                  repo={repo}
                  index={i}
                  isSaved={!!saved[repo.full_name]}
                  onSave={handleToggleSave}
                />
                {item.matchReason && (
                  <p className="text-text-secondary text-[11px] leading-relaxed px-2 text-center">
                    {item.matchReason}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Empty results */}
      {!loading && searched && filteredResults.length === 0 && !error && (
        <div className="bg-surface border border-dashed border-border rounded-lg py-14 px-6 flex flex-col items-center text-center gap-4">
          <SoulMascot state="detective" size="lg" />
          <div>
            <p className="font-display text-2xl text-text-primary">
              {results.length > 0 ? 'No repositories match your active filters' : 'The graveyard returned no matches'}
            </p>
            <p className="text-text-secondary text-sm mt-1">
              {results.length > 0
                ? 'Clear your language or archive filters to view all matches.'
                : 'Broaden your language, star threshold, or inactivity window and search again.'}
            </p>
          </div>
          {results.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setLangFilter('all');
                setHideArchived(false);
              }}
            >
              Reset filters
            </Button>
          )}
        </div>
      )}
    </PageEnter>
  );
}
