'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  RefreshCw,
  ExternalLink,
  GitBranch,
  CheckCircle2,
  XCircle,
  Trash2,
  FolderGit2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Badge } from '@/components/ui/Badge';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { SoulMascot } from '@/components/SoulMascot';
import { PageEnter } from '@/components/MotionPrimitives';
import { useToken } from '@/lib/token-context';
import { triggerHaptic } from '@/lib/haptics';
import { normalizeWorkspace, type NormalizedWorkspace } from '@/lib/workspace-normalize';

type WorkspaceEntry = NormalizedWorkspace;

function statusBadgeVariant(status: WorkspaceEntry['status']): 'success' | 'warning' | 'error' | 'muted' {
  switch (status) {
    case 'ready': return 'success';
    case 'cloning': return 'warning';
    case 'error': return 'error';
    case 'missing': return 'muted';
  }
}

function relativeTime(iso: string): string {
  if (!iso) return 'recently';
  const parsed = new Date(iso).getTime();
  if (Number.isNaN(parsed)) return 'recently';
  const diff = Math.max(0, Date.now() - parsed);
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

export default function WorkspacesPage() {
  const { token } = useToken();

  const [workspaces, setWorkspaces] = useState<WorkspaceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [openResult, setOpenResult] = useState<{ id: string; msg: string; ok: boolean } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchWorkspaces = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/workspaces', {
        headers: { 'x-github-token': token },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to load workspaces');
      setWorkspaces((data.workspaces ?? []).map(normalizeWorkspace));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  async function openWorkspace(id: string) {
    setOpeningId(id);
    setOpenResult(null);
    try {
      const res = await fetch(`/api/workspaces/${id}/open`, {
        method: 'POST',
        headers: { 'x-github-token': token },
      });
      const data = await res.json();
      if (res.ok) {
        triggerHaptic('success');
        setOpenResult({ id, msg: `Opened in ${data.editor ?? 'Kiro'}`, ok: true });
      } else if (data?.code === 'LOCAL_AGENT_REQUIRED') {
        triggerHaptic('tap');
        setOpenResult({
          id,
          msg: 'Cloud Chamber active — click Inspect Chamber to stream Kiro Remote MCP updates, or connect via Control Room -> Kiro IDE.',
          ok: true,
        });
      } else {
        triggerHaptic('error');
        setOpenResult({ id, msg: data.error ?? 'Failed to open editor', ok: false });
      }
    } catch (err: any) {
      triggerHaptic('error');
      setOpenResult({ id, msg: err.message, ok: false });
    } finally {
      setOpeningId(null);
    }
  }

  async function deleteWorkspace(id: string) {
    if (!confirm('Remove this workspace from the registry? Files on disk are not deleted.')) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/workspaces/${id}`, {
        method: 'DELETE',
        headers: { 'x-github-token': token },
      });
      if (res.ok) {
        triggerHaptic('tap');
        setWorkspaces(ws => ws.filter(w => w.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  const anyError = workspaces.some(w => w.status === 'error');
  const headerMascotState = error || anyError
    ? 'broken'
    : !loading && workspaces.length === 0
      ? 'sleeping'
      : 'resurrection';

  return (
    <PageEnter className="flex flex-col gap-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <SoulMascot state={headerMascotState} size="md" priority />
          <div>
            <p className="section-label">Local Revival Environments</p>
            <h1 className="page-title text-4xl sm:text-5xl mt-1">Resurrection Chambers</h1>
            <p className="text-xs sm:text-sm text-text-secondary mt-1">
              Manage cloned repositories, inspect git state, and launch workspaces in Kiro IDE.
            </p>
          </div>
        </div>
        <Button onClick={fetchWorkspaces} disabled={loading} size="sm" variant="secondary">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden />
          <span>Refresh</span>
        </Button>
      </div>

      {error && (
        <ErrorBanner
          title="Could not load Resurrection Chambers"
          error={error}
          onRetry={fetchWorkspaces}
        />
      )}

      {loading && (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      )}

      {!loading && workspaces.length === 0 && !error && (
        <div className="bg-surface border border-dashed border-border rounded-lg py-16 px-6 text-center flex flex-col items-center gap-4">
          <SoulMascot state="sleeping" size="lg" />
          <div>
            <p className="font-display text-2xl text-text-primary">No active workspaces</p>
            <p className="text-sm text-text-secondary mt-1 max-w-md">
              Initialize a local workspace from any Blueprint page or run{' '}
              <code className="bg-elevated px-1.5 py-0.5 rounded text-xs font-mono text-primary">
                reposoul workspace owner/repo
              </code>{' '}
              in your terminal.
            </p>
          </div>
          <Link href="/discover">
            <Button size="sm">Discover Repositories</Button>
          </Link>
        </div>
      )}

      {!loading && workspaces.length > 0 && (
        <div className="flex flex-col gap-3.5">
          {workspaces.map(ws => {
            const [owner, name] = ws.repository.split('/');
            return (
              <div
                key={ws.id}
                className="tactile-card bg-surface border border-border rounded-lg p-4 sm:p-5 flex flex-col gap-3"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <FolderGit2 className="w-4 h-4 text-primary shrink-0" aria-hidden />
                      <Link
                        href={`/workspaces/${ws.id}`}
                        className="font-semibold text-base text-text-primary hover:text-primary transition-colors truncate"
                      >
                        {ws.repository}
                      </Link>
                      <Badge variant={statusBadgeVariant(ws.status)}>{ws.status}</Badge>
                    </div>
                    <p className="text-xs text-text-muted font-mono truncate pl-6">
                      {ws.workspacePath}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <Link href={`/workspaces/${ws.id}`}>
                      <Button size="sm" variant="secondary">Inspect Chamber</Button>
                    </Link>
                    {owner && name && (
                      <Link href={`/investigate/${owner}/${name}`}>
                        <Button size="sm" variant="ghost">Autopsy</Button>
                      </Link>
                    )}
                    <Button
                      size="sm"
                      onClick={() => openWorkspace(ws.id)}
                      loading={openingId === ws.id}
                      title="Open in Kiro IDE"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden />
                      <span>Open in Kiro</span>
                    </Button>
                    <button
                      type="button"
                      onClick={() => deleteWorkspace(ws.id)}
                      disabled={deletingId === ws.id}
                      className="tactile-btn p-2 rounded-md text-text-muted hover:text-error hover:bg-error/10 transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
                      aria-label={`Remove ${ws.repository} from registry`}
                      title="Remove from registry (files on disk are preserved)"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden />
                    </button>
                  </div>
                </div>

                {openResult?.id === ws.id && (
                  <p className={`text-xs font-mono pl-6 ${openResult.ok ? 'text-success' : 'text-error'}`}>
                    {openResult.msg}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-6 text-xs text-text-secondary">
                  <span className="inline-flex items-center gap-1">
                    {ws.hasClone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-text-muted" aria-hidden />
                    )}
                    <span>{ws.hasClone ? 'Cloned locally' : 'Not cloned yet'}</span>
                  </span>

                  {ws.defaultBranch && (
                    <span className="inline-flex items-center gap-1 font-mono text-text-primary">
                      <GitBranch className="w-3 h-3 text-text-muted" aria-hidden />
                      {ws.defaultBranch}
                    </span>
                  )}

                  <span>{ws.hasBlueprint ? 'Blueprint linked' : 'No blueprint'}</span>
                  {ws.headCommit && <span className="font-mono text-text-muted">{ws.headCommit.slice(0, 8)}</span>}
                  <span className="text-text-muted">Created {relativeTime(ws.createdAt)}</span>
                  <span className="text-text-muted">Accessed {relativeTime(ws.lastAccessedAt)}</span>
                </div>

                {ws.statusNote && ws.status !== 'ready' && (
                  <p className="text-xs text-error pl-6 leading-relaxed font-mono">
                    {ws.statusNote}
                  </p>
                )}

                {ws.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pl-6">
                    {ws.tags.map(tag => (
                      <Badge key={tag} variant="default">{tag}</Badge>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!loading && workspaces.length > 0 && (
        <p className="text-xs text-text-muted text-center pb-2">
          Removing a workspace from the registry never deletes your local files on disk.
        </p>
      )}
    </PageEnter>
  );
}
