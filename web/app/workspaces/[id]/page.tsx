'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Radio, RefreshCw } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { SoulMascot } from '@/components/SoulMascot';
import { PageEnter } from '@/components/MotionPrimitives';
import { useToken } from '@/lib/token-context';
import { useWorkspaceEvents } from '@/lib/use-workspace-events';
import { OverviewTab } from '@/components/workspace/OverviewTab';
import { FilesTab } from '@/components/workspace/FilesTab';
import { GitTab } from '@/components/workspace/GitTab';
import { ValidationTab } from '@/components/workspace/ValidationTab';
import { TasksTab } from '@/components/workspace/TasksTab';
import { ReleaseTab } from '@/components/workspace/ReleaseTab';
import { triggerHaptic } from '@/lib/haptics';
import { normalizeWorkspace } from '@/lib/workspace-normalize';

type TabId = 'overview' | 'files' | 'git' | 'validation' | 'tasks' | 'release';

const TABS: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'files', label: 'Files & Diff' },
  { id: 'git', label: 'Git' },
  { id: 'validation', label: 'Validation' },
  { id: 'tasks', label: 'Live Feed' },
  { id: 'release', label: 'Release' },
];

function connLabel(state: string, mode: 'realtime' | 'sse'): { cls: string; text: string } {
  switch (state) {
    case 'connected':
      return {
        cls:  'border-success/35 bg-success/10 text-success',
        text: mode === 'realtime' ? 'Realtime Live' : 'SSE Connected',
      };
    case 'connecting': return { cls: 'border-warning/35 bg-warning/10 text-warning', text: 'Connecting…' };
    case 'error': return { cls: 'border-error/35 bg-error/10 text-error', text: 'Stream Offline' };
    default: return { cls: 'border-border bg-surface text-text-muted', text: 'Disconnected' };
  }
}

export default function WorkspaceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useToken();

  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [workspace, setWorkspace] = useState<any>(null);
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isWatching, setIsWatching] = useState(false);
  const [monitorLoading, setMonitorLoading] = useState(false);

  const {
    events,
    connectionState,
    transportMode,
    connect: reconnect,
  } = useWorkspaceEvents(id ?? null, { autoStart: false });

  const loadWorkspace = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [wsRes, stRes, monRes] = await Promise.all([
        fetch(`/api/workspaces/${id}`, { headers: { 'x-github-token': token } }),
        fetch(`/api/workspaces/${id}/status`, { headers: { 'x-github-token': token } }),
        fetch(`/api/workspaces/${id}/monitor`, { headers: { 'x-github-token': token } }),
      ]);

      const wsData = await wsRes.json();
      if (!wsRes.ok) throw new Error(wsData.error ?? 'Workspace not found');
      setWorkspace(normalizeWorkspace(wsData.workspace));

      if (stRes.ok) setStatus(await stRes.json());
      if (monRes.ok) {
        const monData = await monRes.json();
        setIsWatching(monData.isWatching);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  async function toggleMonitor() {
    if (!id) return;
    setMonitorLoading(true);
    try {
      const action = isWatching ? 'stop' : 'start';
      const res = await fetch(`/api/workspaces/${id}/monitor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-github-token': token },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok) {
        triggerHaptic('tap');
        setIsWatching(data.isWatching);
      }
    } finally {
      setMonitorLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-surface border border-border rounded-lg py-20 px-6 flex flex-col items-center gap-4 text-center">
        <SoulMascot
          state="resurrection"
          size="lg"
          priority
          label="Opening Chamber"
          message="Inspecting workspace registry, git status snapshot, and live monitor channel…"
        />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorBanner
        title="Could not open Resurrection Chamber"
        error={error}
        likelyCause="Workspace ID does not exist in the registry or the local directory is inaccessible."
        onRetry={loadWorkspace}
        backHref="/workspaces"
        backLabel="Back to Chambers"
      />
    );
  }

  if (!workspace) return null;

  const conn = connLabel(connectionState, transportMode);

  return (
    <PageEnter className="flex flex-col gap-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-text-muted flex items-center gap-2">
        <Link href="/workspaces" className="hover:text-primary transition-colors">Resurrection Chambers</Link>
        <span>/</span>
        <span className="text-text-primary font-mono">{workspace.repository}</span>
      </nav>

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <SoulMascot
            state={workspace.status === 'error' ? 'broken' : 'resurrection'}
            size="md"
            priority
          />
          <div className="min-w-0">
            <p className="section-label">Active Chamber</p>
            <h1 className="page-title text-2xl sm:text-4xl mt-1 truncate">{workspace.repository}</h1>
            <p className="text-xs text-text-muted font-mono mt-1 truncate">{workspace.workspacePath}</p>
          </div>
        </div>

        {/* Live SSE status pill */}
        <div className="flex items-center gap-2 shrink-0">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${conn.cls}`}>
            <Radio className={`w-3.5 h-3.5 ${connectionState === 'connected' ? 'animate-pulse' : ''}`} aria-hidden />
            <span>{conn.text}</span>
          </span>
          {connectionState === 'error' && (
            <button
              type="button"
              onClick={reconnect}
              className="tactile-btn inline-flex items-center gap-1 text-xs text-primary hover:underline px-2 py-1"
            >
              <RefreshCw className="w-3 h-3" aria-hidden />
              Reconnect
            </button>
          )}
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex border-b border-border gap-1 overflow-x-auto" role="tablist" aria-label="Workspace sections">
        {TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => {
              triggerHaptic('tap');
              setActiveTab(tab.id);
            }}
            className={`tactile-btn px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors -mb-px ${activeTab === tab.id
              ? 'border-primary text-primary'
              : 'border-transparent text-text-secondary hover:text-text-primary'
              }`}
          >
            {tab.label}
            {tab.id === 'tasks' && events.length > 0 && (
              <span className="ml-1.5 text-[11px] font-mono bg-primary/20 text-primary rounded-full px-1.5 py-0.5">
                {events.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="min-h-[380px]" data-lenis-prevent>
        {activeTab === 'overview' && (
          <OverviewTab
            workspace={workspace}
            status={status}
            isWatching={isWatching}
            eventCount={events.length}
            onToggleMonitor={toggleMonitor}
            monitorLoading={monitorLoading}
          />
        )}
        {activeTab === 'files' && <FilesTab workspaceId={id} events={events} />}
        {activeTab === 'git' && <GitTab workspaceId={id} events={events} initialStatus={status} />}
        {activeTab === 'validation' && <ValidationTab repository={workspace.repository} />}
        {activeTab === 'tasks' && <TasksTab events={events} />}
        {activeTab === 'release' && (
          <ReleaseTab
            repository={workspace.repository}
            hasBlueprint={workspace.hasBlueprint}
            headCommit={status?.headCommit ?? null}
            currentBranch={status?.currentBranch ?? null}
          />
        )}
      </div>
    </PageEnter>
  );
}
