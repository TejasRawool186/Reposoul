'use client';

import React, { useState, useEffect } from 'react';
import { Spinner } from '@/components/ui/Spinner';

interface WorkspaceEvent {
  id: string;
  type: string;
  detail?: string;
  timestamp: string;
}

interface StatusSnapshot {
  hasRepo: boolean;
  currentBranch: string | null;
  headCommit: string | null;
  pendingChanges: number;
  statusLines: string[];
  capturedAt: string;
}

interface Props {
  workspaceId: string;
  events: WorkspaceEvent[];
  initialStatus: StatusSnapshot | null;
}

function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 5)  return 'just now';
  if (s < 60) return `${s}s ago`;
  return `${Math.floor(s / 60)}m ago`;
}

export function GitTab({ workspaceId, events, initialStatus }: Props) {
  const [status, setStatus]   = useState<StatusSnapshot | null>(initialStatus);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  async function fetchStatus() {
    setLoading(true); setError('');
    try {
      const res  = await fetch(`/api/workspaces/${workspaceId}/status`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Status fetch failed');
      setStatus(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  // Refresh status when a git event arrives
  const gitEventCount = events.filter(e => e.type === 'git_commit' || e.type === 'git_branch_changed').length;
  useEffect(() => {
    if (gitEventCount > 0) fetchStatus();
  }, [gitEventCount]);

  const gitEvents = events.filter(e =>
    e.type === 'git_commit' || e.type === 'git_branch_changed',
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Status snapshot */}
      <section className="bg-surface border border-border rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider">Status</h2>
          <button onClick={fetchStatus} disabled={loading}
            className="text-xs text-primary hover:underline disabled:opacity-50">
            {loading ? <Spinner size="sm" /> : 'Refresh'}
          </button>
        </div>

        {error && <p className="text-sm text-error mb-2">{error}</p>}

        {!status?.hasRepo ? (
          <p className="text-sm text-text-muted">No git repository found in repo/ directory.</p>
        ) : (
          <div className="flex flex-col gap-1">
            <div className="flex gap-8 text-sm mb-3">
              <div>
                <span className="text-text-muted text-xs mr-2">Branch</span>
                <span className="font-mono text-text-primary">{status.currentBranch ?? '—'}</span>
              </div>
              <div>
                <span className="text-text-muted text-xs mr-2">HEAD</span>
                <span className="font-mono text-text-primary">{status.headCommit?.slice(0, 12) ?? '—'}</span>
              </div>
              <div>
                <span className="text-text-muted text-xs mr-2">Pending</span>
                <span className={status.pendingChanges > 0 ? 'text-warning font-medium' : 'text-success'}>
                  {status.pendingChanges}
                </span>
              </div>
            </div>

            {status.statusLines.length > 0 && (
              <div className="bg-elevated border border-border rounded p-3 font-mono text-xs text-text-secondary leading-relaxed max-h-48 overflow-y-auto">
                {status.statusLines.map((line, i) => (
                  <div key={i} className={
                    line.startsWith(' M') ? 'text-warning' :
                    line.startsWith('??') ? 'text-text-muted' :
                    line.startsWith(' A') ? 'text-success' :
                    line.startsWith(' D') ? 'text-error' :
                    'text-text-secondary'
                  }>{line}</div>
                ))}
              </div>
            )}

            <p className="text-xs text-text-muted mt-1">
              Snapshot at {new Date(status.capturedAt).toLocaleTimeString()}
            </p>
          </div>
        )}
      </section>

      {/* Git events log */}
      <section>
        <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">
          Git Events ({gitEvents.length})
        </h2>
        {gitEvents.length === 0 ? (
          <p className="text-sm text-text-muted">No git events received yet.</p>
        ) : (
          <div className="bg-surface border border-border rounded-lg divide-y divide-border max-h-64 overflow-y-auto">
            {[...gitEvents].reverse().map(e => (
              <div key={e.id} className="flex items-center gap-3 px-3 py-2 text-xs">
                <span className="text-primary font-mono font-bold w-6">
                  {e.type === 'git_commit' ? '⬦' : '⌥'}
                </span>
                <span className="text-text-secondary flex-1">{e.detail ?? e.type}</span>
                <span className="text-text-muted flex-shrink-0">{relTime(e.timestamp)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
