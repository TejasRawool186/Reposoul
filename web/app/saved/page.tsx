'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { GraveyardCard } from '@/components/GraveyardCard';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

export default function PreservedSoulsPage() {
  const [repos, setRepos]     = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  const fetchSaved = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/saved-repos');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to load saved repositories');
      setRepos(data.repos ?? []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSaved(); }, [fetchSaved]);

  async function unsave(id: string) {
    await fetch(`/api/saved-repos?id=${id}`, { method: 'DELETE' });
    setRepos(r => r.filter(x => x.id !== id));
  }

  return (
    <div className="flex flex-col gap-8 animate-fade-in">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-5xl text-text-primary leading-none" style={{ letterSpacing: '-0.02em' }}>
            Preserved Souls
          </h1>
          <p className="text-text-muted mt-2" style={{ fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            Your shortlisted repositories
          </p>
        </div>
        {repos.length > 0 && (
          <Button size="sm" variant="secondary" onClick={fetchSaved}>Refresh</Button>
        )}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-error/10 border border-error/30 rounded px-4 py-3 text-sm text-error">
          {error}
        </div>
      )}

      {/* Empty state */}
      {!loading && repos.length === 0 && !error && (
        <div className="text-center py-24 border border-dashed border-border rounded-lg flex flex-col items-center gap-4">
          <div className="text-6xl opacity-20" aria-hidden>👻</div>
          <div>
            <p className="font-display text-xl text-text-muted">No preserved souls</p>
            <p className="text-text-muted text-sm mt-1">
              Save repositories from search results to shortlist them here.
            </p>
          </div>
          <Link href="/discover">
            <Button size="sm">Search the graveyard</Button>
          </Link>
        </div>
      )}

      {/* Grid */}
      {!loading && repos.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <span className="text-text-muted text-xs">
              {repos.length} soul{repos.length !== 1 ? 's' : ''} preserved
            </span>
          </div>
          <div className="grid gap-x-6 gap-y-14 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {repos.map((entry: any, i: number) => (
              <GraveyardCard
                key={entry.id}
                repo={entry.repository}
                index={i}
                isSaved
                onSave={() => unsave(entry.id)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
