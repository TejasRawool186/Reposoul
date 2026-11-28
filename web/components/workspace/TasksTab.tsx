'use client';

import React from 'react';

interface WorkspaceEvent {
  id: string;
  type: string;
  path?: string;
  detail?: string;
  timestamp: string;
}

interface Props {
  events: WorkspaceEvent[];
}

function typeLabel(type: string): string {
  return type.replace(/_/g, ' ');
}

function typeColor(type: string): string {
  if (type.startsWith('file_'))  return 'text-warning';
  if (type.startsWith('git_'))   return 'text-primary';
  if (type === 'monitor_started' || type === 'monitor_stopped') return 'text-text-muted';
  if (type === 'error')          return 'text-error';
  return 'text-text-secondary';
}

function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 5)  return 'just now';
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

export function TasksTab({ events }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-text-primary">Event Log</h2>
        <span className="text-xs text-text-muted">{events.length} event{events.length !== 1 ? 's' : ''} in session</span>
      </div>

      {events.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-border rounded-lg">
          <p className="text-text-muted text-sm">No events yet.</p>
          <p className="text-xs text-text-muted mt-1">Start the watcher from the Overview tab to see live activity.</p>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-lg divide-y divide-border max-h-[520px] overflow-y-auto">
          {[...events].reverse().map(e => (
            <div key={e.id} className="flex items-start gap-3 px-3 py-2.5">
              <span className={`text-xs font-mono font-semibold mt-0.5 w-28 flex-shrink-0 ${typeColor(e.type)}`}>
                {typeLabel(e.type)}
              </span>
              <span className="text-xs text-text-secondary flex-1 min-w-0 font-mono truncate">
                {e.path ?? e.detail ?? '—'}
              </span>
              <span className="text-xs text-text-muted flex-shrink-0">{relTime(e.timestamp)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
