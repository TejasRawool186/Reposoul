'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useToken } from '@/lib/token-context';

export function Topbar() {
  const { token, setToken, hasToken } = useToken();
  const [editing, setEditing]       = useState(false);
  const [draft, setDraft]           = useState('');
  const [search, setSearch]         = useState('');
  const [groqSet, setGroqSet]       = useState(false);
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
    // If owner/repo format, go to investigate; else AI search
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
      {/* Global search */}
      <form onSubmit={handleSearch} className="flex-1 max-w-md">
        <div className="relative">
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted text-xs" aria-hidden>⚰</span>
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Exhume a repository or search…"
            className="w-full bg-elevated border border-border rounded pl-7 pr-3 py-1.5 text-xs text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors"
          />
        </div>
      </form>

      {/* Status indicators */}
      <div className="hidden sm:flex items-center gap-3 text-xs">
        {/* GitHub status */}
        <div className="flex items-center gap-1.5" title={hasToken ? 'GitHub connected' : 'No GitHub token'}>
          <span className={`h-1.5 w-1.5 rounded-full ${hasToken ? 'bg-success' : 'bg-text-muted'}`} />
          <span className="text-text-muted" style={{ fontSize: '10px' }}>GitHub</span>
        </div>
        {/* Groq AI status */}
        <div className="flex items-center gap-1.5" title={groqSet ? 'AI active (Groq)' : 'AI fallback mode'}>
          <span className={`h-1.5 w-1.5 rounded-full ${groqSet ? 'bg-primary animate-pulse' : 'bg-text-muted'}`} />
          <span className="text-text-muted" style={{ fontSize: '10px' }}>AI</span>
        </div>
      </div>

      {/* Token control */}
      <div className="flex items-center gap-2 shrink-0">
        {editing ? (
          <div className="flex items-center gap-1.5">
            <input
              type="password"
              autoFocus
              placeholder="ghp_ or gho_…"
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setEditing(false); }}
              className="bg-elevated border border-primary rounded px-2 py-1 text-xs text-text-primary w-36 focus:outline-none"
            />
            <button onClick={handleSave} className="text-xs text-primary hover:text-secondary transition-colors">Save</button>
            <button onClick={() => setEditing(false)} className="text-xs text-text-muted hover:text-text-primary">✕</button>
          </div>
        ) : (
          <button
            onClick={() => { setEditing(true); setDraft(''); }}
            className="flex items-center gap-1.5 text-xs px-2 py-1 rounded border transition-colors"
            style={hasToken
              ? { borderColor: 'rgba(101,163,13,0.4)', color: '#65A30D', backgroundColor: 'rgba(101,163,13,0.08)' }
              : { borderColor: 'var(--border)', color: 'var(--text-3)' }}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${hasToken ? 'bg-success' : 'bg-text-muted'}`} />
            {hasToken ? 'Token set' : 'Set token'}
          </button>
        )}
      </div>
    </header>
  );
}
