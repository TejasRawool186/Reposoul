'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Spinner } from '@/components/ui/Spinner';
import { useToken } from '@/lib/token-context';
import { useWorkspaceEvents } from '@/lib/use-workspace-events';
import { OverviewTab }    from '@/components/workspace/OverviewTab';
import { FilesTab }       from '@/components/workspace/FilesTab';
import { GitTab }         from '@/components/workspace/GitTab';
import { ValidationTab }  from '@/components/workspace/ValidationTab';
import { TasksTab }       from '@/components/workspace/TasksTab';
import { ReleaseTab }     from '@/components/workspace/ReleaseTab';

type TabId = 'overview' | 'files' | 'git' | 'validation' | 'tasks' | 'release';

const TABS: { id: TabId; label: string }[] = [
  { id: 'overview',   label: 'Overview'   },
  { id: 'files',      label: 'Files'      },
  { id: 'git',        label: 'Git'        },
  { id: 'validation', label: 'Validation' },
  { id: 'tasks',      label: 'Events'     },
  { id: 'release',    label: 'Release'    },
];

function connDot(state: string): string {
  switch (state) {
    case 'connected':   return 'bg-success animate-pulse';
    case 'connecting':  return 'bg-warning animate-pulse';
    case 'error':       return 'bg-error';
    default:            return 'bg-text-muted';
  }
}

export default function WorkspaceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useToken();

  const [activeTab, setActiveTab]       = useState<TabId>('overview');
  const [workspace, setWorkspace]       = useState<any>(null);
  const [status, setStatus]             = useState<any>(null);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');
  const [isWatching, setIsWatching]     = useState(false);
  const [monitorLoading, setMonitorLoading] = useState(false);

  // SSE hook
  const {
    events,
    connectionState,
    connect: reconnect,
    clearEvents,
  } = useWorkspaceEvents(id ?? null, { autoStart: false });

  // Load workspace + status
  const loadWorkspace = useCallback(async () => {
    if (!id) return;
    setLoading(true); setError('');
    try {
      const [wsRes, stRes, monRes] = await Promise.all([
        fetch(`/api/workspaces/${id}`,         { headers: { 'x-github-token': token } }),
        fetch(`/api/workspaces/${id}/status`,  { headers: { 'x-github-token': token } }),
        fetch(`/api/workspaces/${id}/monitor`, { headers: { 'x-github-token': token } }),
      ]);

      const wsData  = await wsRes.json();
      if (!wsRes.ok) throw new Error(wsData.error ?? 'Workspace not found');
      setWorkspace(wsData.workspace);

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

  useEffect(() => { loadWorkspace(); }, [loadWorkspace]);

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
      if (res.ok) setIsWatching(data.isWatching);
    } finally {
      setMonitorLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <p className="text-error text-sm">{error}</p>
        <Link href="/workspaces" className="text-xs text-primary hover:underline">
          Back to workspaces
        </Link>
      </div>
    );
  }

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      {/* Page header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-text-muted mb-1">
            <Link href="/workspaces" className="hover:text-primary transition-colors">Workspaces</Link>
            <span>/</span>
            <span className="text-text-primary">{workspace.repository}</span>
          </div>
          <h1 className="text-xl font-bold text-text-primary">{workspace.repository}</h1>
          <p className="text-xs text-text-muted font-mono mt-0.5">{workspace.workspacePath}</p>
        </div>

        {/* SSE connection indicator */}
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <span className={`h-1.5 w-1.5 rounded-full ${connDot(connectionState)}`} />
          <span>{connectionState}</span>
          {connectionState === 'error' && (
            <button onClick={reconnect} className="text-primary hover:underline ml-1">Reconnect</button>
          )}
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex border-b border-border gap-1 overflow-x-auto">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors -mb-px ${
              activeTab === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-text-secondary hover:text-text-primary'
            }`}
          >
            {tab.label}
            {tab.id === 'tasks' && events.length > 0 && (
              <span className="ml-1.5 text-xs bg-primary/20 text-primary rounded-full px-1.5 py-0.5">
                {events.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="min-h-[400px]">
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
        {activeTab === 'files' && (
          <FilesTab workspaceId={id} events={events} />
        )}
        {activeTab === 'git' && (
          <GitTab workspaceId={id} events={events} initialStatus={status} />
        )}
        {activeTab === 'validation' && (
          <ValidationTab repository={workspace.repository} />
        )}
        {activeTab === 'tasks' && (
          <TasksTab events={events} />
        )}
        {activeTab === 'release' && (
          <ReleaseTab
            repository={workspace.repository}
            hasBlueprint={workspace.hasBlueprint}
            headCommit={status?.headCommit ?? null}
            currentBranch={status?.currentBranch ?? null}
          />
        )}
      </div>
    </div>
  );
}
