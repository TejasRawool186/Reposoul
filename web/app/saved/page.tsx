'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { RefreshCw } from 'lucide-react';
import { GraveyardCard } from '@/components/GraveyardCard';
import { SoulMascot } from '@/components/SoulMascot';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PageEnter } from '@/components/MotionPrimitives';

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

  useEffect(() => {
    fetchSaved();
  }, [fetchSaved]);

  async function unsave(id: string) {
    await fetch(`/api/saved-repos?id=${id}`, { method: 'DELETE' });
    setRepos(r => r.filter(x => x.id !== id));
  }

  return (
    <PageEnter className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <SoulMascot state={!loading && repos.length === 0 ? 'sleeping' : 'idle'} size="md" priority />
          <div>
            <p className="section-label">Shortlisted Candidates</p>
            <h1 className="page-title text-4xl sm:text-5xl mt-1">Preserved Souls</h1>
          </div>
        </div>
        {repos.length > 0 && (
          <Button size="sm" variant="secondary" onClick={fetchSaved}>
            <RefreshCw className="w-3.5 h-3.5" aria-hidden />
            Refresh
          </Button>
        )}
      </div>

      {loading && (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      )}

      {error && (
        <ErrorBanner
          title="Could not load Preserved Souls"
          error={error}
          onRetry={fetchSaved}
        />
      )}

      {!loading && repos.length === 0 && !error && (
        <div className="bg-surface border border-dashed border-border rounded-lg py-20 px-6 flex flex-col items-center text-center gap-4">
          <SoulMascot state="sleeping" size="lg" />
          <div>
            <p className="font-display text-2xl text-text-primary">No preserved souls yet</p>
            <p className="text-text-secondary text-sm mt-1 max-w-md">
              Bookmark promising abandoned repositories from The Graveyard to keep them ready for autopsy and revival.
            </p>
          </div>
          <Link href="/discover">
            <Button size="sm">Explore The Graveyard</Button>
          </Link>
        </div>
      )}

      {!loading && repos.length > 0 && (
        <>
          <div className="flex items-center justify-between border-b border-border pb-3">
            <span className="text-text-secondary text-xs font-mono">
              {repos.length} soul{repos.length !== 1 ? 's' : ''} preserved
            </span>
          </div>
          <div className="grid gap-x-6 gap-y-14 grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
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
    </PageEnter>
  );
}
