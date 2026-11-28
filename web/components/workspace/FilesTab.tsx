'use client';

import React, { useState, useEffect } from 'react';
import { Spinner } from '@/components/ui/Spinner';

interface WorkspaceEvent {
  id: string;
  type: string;
  path?: string;
  timestamp: string;
}

interface Props {
  workspaceId: string;
  events: WorkspaceEvent[];
}

const FILE_EVENTS = new Set(['file_added', 'file_changed', 'file_deleted', 'file_renamed']);

function eventIcon(type: string): string {
  switch (type) {
    case 'file_added':   return '+';
    case 'file_changed': return '~';
    case 'file_deleted': return '−';
    case 'file_renamed': return '→';
    default:             return '·';
  }
}

function eventColor(type: string): string {
  switch (type) {
    case 'file_added':   return 'text-success';
    case 'file_changed': return 'text-warning';
    case 'file_deleted': return 'text-error';
    case 'file_renamed': return 'text-primary';
    default:             return 'text-text-muted';
  }
}

function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 5)   return 'just now';
  if (s < 60)  return `${s}s ago`;
  return `${Math.floor(s / 60)}m ago`;
}

export function FilesTab({ workspaceId, events }: Props) {
  const [diff, setDiff]       = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  async function fetchDiff() {
    setLoading(true); setError('');
    try {
      const res  = await fetch(`/api/workspaces/${workspaceId}/diff`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Diff failed');
      setDiff(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchDiff(); }, [workspaceId]);

  const fileEvents = events.filter(e => FILE_EVENTS.has(e.type));

  return (
    <div className="flex flex-col gap-6">
      {/* Live activity */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider">
            Live Activity ({fileEvents.length})
          </h2>
        </div>
        {fileEvents.length === 0 ? (
          <p className="text-sm text-text-muted">No file events yet. Start the watcher from the Overview tab.</p>
        ) : (
          <div className="bg-surface border border-border rounded-lg divide-y divide-border max-h-64 overflow-y-auto">
            {[...fileEvents].reverse().map(e => (
              <div key={e.id} className="flex items-center gap-3 px-3 py-2 text-xs">
                <span className={`font-mono font-bold w-4 ${eventColor(e.type)}`}>{eventIcon(e.type)}</span>
                <span className="font-mono text-text-primary flex-1 truncate">{e.path ?? '—'}</span>
                <span className="text-text-muted flex-shrink-0">{relTime(e.timestamp)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Uncommitted diff */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider">
            Uncommitted Changes {diff ? `(${diff.totalChanges})` : ''}
          </h2>
          <button onClick={fetchDiff} disabled={loading}
            className="text-xs text-primary hover:underline disabled:opacity-50">
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        {loading && <div className="flex justify-center py-6"><Spinner /></div>}
        {error   && <p className="text-sm text-error">{error}</p>}

        {!loading && diff && (
          diff.entries.length === 0 ? (
            <p className="text-sm text-text-muted">No uncommitted changes.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {diff.entries.map((entry: any) => (
                <div key={entry.path} className="bg-surface border border-border rounded-lg overflow-hidden">
                  <div className={`flex items-center gap-2 px-3 py-2 text-xs border-b border-border ${eventColor('file_' + entry.status)}`}>
                    <span className="font-mono font-bold">{eventIcon('file_' + entry.status)}</span>
                    <span className="font-mono font-medium">{entry.path}</span>
                    <span className="ml-auto text-text-muted">{entry.status}</span>
                  </div>
                  {entry.patch && (
                    <pre className="text-xs font-mono text-text-secondary p-3 overflow-x-auto max-h-48 leading-relaxed whitespace-pre-wrap">
                      {entry.patch}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )
        )}
      </section>
    </div>
  );
}
