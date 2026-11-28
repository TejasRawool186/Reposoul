'use client';

import React from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';

interface WorkspaceEntry {
  id: string;
  repository: string;
  workspacePath: string;
  status: string;
  statusNote: string | null;
  hasClone: boolean;
  hasBlueprint: boolean;
  defaultBranch: string | null;
  headCommit: string | null;
  tags: string[];
  createdAt: string;
  lastAccessedAt: string;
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
  workspace: WorkspaceEntry;
  status: StatusSnapshot | null;
  isWatching: boolean;
  eventCount: number;
  onToggleMonitor: () => void;
  monitorLoading: boolean;
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 py-2 border-b border-border last:border-0">
      <span className="text-xs text-text-muted w-36 flex-shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-text-primary">{value}</span>
    </div>
  );
}

export function OverviewTab({ workspace, status, isWatching, eventCount, onToggleMonitor, monitorLoading }: Props) {
  return (
    <div className="flex flex-col gap-6">
      {/* Workspace info */}
      <section className="bg-surface border border-border rounded-lg p-4">
        <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">Workspace</h2>
        <Row label="Repository"
          value={
            <a href={`https://github.com/${workspace.repository}`} target="_blank" rel="noopener noreferrer"
              className="text-primary hover:underline">
              {workspace.repository}
            </a>
          }
        />
        <Row label="Local path" value={<span className="font-mono text-xs">{workspace.workspacePath}</span>} />
        <Row label="Status"
          value={
            <span className={`font-medium ${workspace.status === 'ready' ? 'text-success' : workspace.status === 'missing' ? 'text-text-muted' : 'text-error'}`}>
              {workspace.status}
            </span>
          }
        />
        {workspace.statusNote && (
          <Row label="Note" value={<span className="text-error text-xs">{workspace.statusNote}</span>} />
        )}
        <Row label="Clone" value={workspace.hasClone ? <span className="text-success">Yes</span> : <span className="text-text-muted">No</span>} />
        <Row label="Blueprint" value={workspace.hasBlueprint ? <span className="text-success">Yes</span> : <span className="text-text-muted">No</span>} />
        {workspace.tags.length > 0 && (
          <Row label="Tags" value={
            <div className="flex flex-wrap gap-1">
              {workspace.tags.map(t => <Badge key={t}>{t}</Badge>)}
            </div>
          } />
        )}
      </section>

      {/* Git snapshot */}
      <section className="bg-surface border border-border rounded-lg p-4">
        <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">Git</h2>
        {status?.hasRepo ? (
          <>
            <Row label="Branch"      value={<span className="font-mono text-xs">{status.currentBranch ?? '—'}</span>} />
            <Row label="HEAD"        value={<span className="font-mono text-xs">{status.headCommit?.slice(0, 12) ?? '—'}</span>} />
            <Row label="Pending"     value={<span className={status.pendingChanges > 0 ? 'text-warning' : 'text-success'}>{status.pendingChanges} change{status.pendingChanges !== 1 ? 's' : ''}</span>} />
            <Row label="Snapshot at" value={<span className="text-xs">{new Date(status.capturedAt).toLocaleTimeString()}</span>} />
          </>
        ) : (
          <p className="text-sm text-text-muted">
            {workspace.hasClone ? 'Clone exists but no .git directory found' : 'No clone — run reposoul workspace to clone'}
          </p>
        )}
      </section>

      {/* Monitor control */}
      <section className="bg-surface border border-border rounded-lg p-4">
        <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">Live Monitor</h2>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${isWatching ? 'bg-success animate-pulse' : 'bg-text-muted'}`} />
            <span className="text-sm text-text-primary">{isWatching ? 'Watching for changes' : 'Watcher stopped'}</span>
            {eventCount > 0 && (
              <span className="text-xs text-text-muted">({eventCount} event{eventCount !== 1 ? 's' : ''} received)</span>
            )}
          </div>
          <button
            onClick={onToggleMonitor}
            disabled={monitorLoading || workspace.status === 'missing'}
            className={`text-xs px-3 py-1.5 rounded border transition-colors ${
              isWatching
                ? 'border-error/40 text-error hover:bg-error/10'
                : 'border-primary/40 text-primary hover:bg-primary/10'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {monitorLoading ? '…' : isWatching ? 'Stop watching' : 'Start watching'}
          </button>
        </div>
      </section>

      {/* Quick links */}
      <section className="flex gap-3">
        <Link href={`/investigate/${workspace.repository.split('/')[0]}/${workspace.repository.split('/')[1]}`}
          className="text-xs px-3 py-1.5 rounded border border-border text-text-secondary hover:border-primary/40 hover:text-primary transition-colors">
          Full Analysis
        </Link>
        <Link href={`/blueprint/${workspace.repository.split('/')[0]}/${workspace.repository.split('/')[1]}`}
          className="text-xs px-3 py-1.5 rounded border border-border text-text-secondary hover:border-primary/40 hover:text-primary transition-colors">
          Revival Blueprint
        </Link>
      </section>
    </div>
  );
}
