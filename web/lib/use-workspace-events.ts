'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseBrowser } from '@/lib/supabase-browser';

export interface WorkspaceEvent {
  id: string;
  workspaceId: string;
  type: string;
  path?: string;
  detail?: string;
  timestamp: string;
}

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';
export type EventTransportMode = 'realtime' | 'sse';

export interface UseWorkspaceEventsOptions {
  /** Maximum events to keep in memory (default: 100) */
  maxEvents?: number;
  /** Auto-reconnect on error (default: true) */
  autoReconnect?: boolean;
  /** Reconnect delay in ms (default: 3000) */
  reconnectDelayMs?: number;
  /** Whether to start the watcher automatically (default: true) */
  autoStart?: boolean;
}

export interface UseWorkspaceEventsReturn {
  events: WorkspaceEvent[];
  connectionState: ConnectionState;
  transportMode: EventTransportMode;
  lastEventId: string | null;
  error: string | null;
  connect: () => void;
  disconnect: () => void;
  clearEvents: () => void;
}

const SSE_EVENT_TYPES = [
  'file_added', 'file_changed', 'file_deleted', 'file_renamed',
  'git_commit', 'git_branch_changed',
  'task_started', 'task_progress', 'task_completed', 'task_failed',
  'validation_started', 'validation_completed', 'validation_failed',
  'monitor_started', 'monitor_stopped', 'error',
] as const;

/**
 * useWorkspaceEvents
 *
 * Cloud mode (Supabase configured):
 *   1. Loads durable task history from `GET /api/workspaces/[id]/tasks`.
 *   2. Subscribes to Supabase Realtime channel `workspace:<id>` for live
 *      `workspace_event` broadcasts from remote MCP tools.
 *
 * Local fallback (Supabase not configured):
 *   Opens an SSE connection to `/api/workspaces/[id]/events`.
 */
export function useWorkspaceEvents(
  workspaceId: string | null,
  options: UseWorkspaceEventsOptions = {},
): UseWorkspaceEventsReturn {
  const {
    maxEvents        = 100,
    autoReconnect    = true,
    reconnectDelayMs = 3_000,
    autoStart        = true,
  } = options;

  const supabase = getSupabaseBrowser();
  const transportMode: EventTransportMode = supabase ? 'realtime' : 'sse';

  const [events, setEvents]               = useState<WorkspaceEvent[]>([]);
  const [connectionState, setConnection]  = useState<ConnectionState>('disconnected');
  const [lastEventId, setLastEventId]     = useState<string | null>(null);
  const [error, setError]                 = useState<string | null>(null);

  const esRef             = useRef<EventSource | null>(null);
  const channelRef        = useRef<RealtimeChannel | null>(null);
  const reconnectTimer    = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastEventIdRef    = useRef<string | null>(null);
  const mountedRef        = useRef(true);

  const appendEvent = useCallback(
    (event: WorkspaceEvent) => {
      if (!mountedRef.current || !event?.id) return;
      lastEventIdRef.current = event.id;
      setLastEventId(event.id);
      setEvents((prev) => {
        if (prev.some((e) => e.id === event.id)) return prev;
        const next = [...prev, event];
        return next.length > maxEvents ? next.slice(next.length - maxEvents) : next;
      });
    },
    [maxEvents],
  );

  const disconnect = useCallback(() => {
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    if (channelRef.current && supabase) {
      supabase.removeChannel(channelRef.current).catch(() => {});
      channelRef.current = null;
    }
    if (mountedRef.current) setConnection('disconnected');
  }, [supabase]);

  const connect = useCallback(() => {
    if (!workspaceId) return;
    disconnect();

    if (!mountedRef.current) return;
    setConnection('connecting');
    setError(null);

    // ── Cloud path: Supabase Realtime + durable tasks history ────────────────
    if (supabase) {
      // Load durable history first (non-blocking if table empty)
      fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/tasks?limit=${maxEvents}`, {
        cache: 'no-store',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!mountedRef.current || !Array.isArray(data?.tasks)) return;
          setEvents((prev) => {
            const merged = [...data.tasks];
            for (const existing of prev) {
              if (!merged.some((t: WorkspaceEvent) => t.id === existing.id)) {
                merged.push(existing);
              }
            }
            return merged.length > maxEvents ? merged.slice(merged.length - maxEvents) : merged;
          });
          if (data.tasks.length > 0) {
            const latest = data.tasks[data.tasks.length - 1];
            lastEventIdRef.current = latest.id;
            setLastEventId(latest.id);
          }
        })
        .catch(() => {});

      const channel = supabase.channel(`workspace:${workspaceId}`);
      channelRef.current = channel;

      channel
        .on('broadcast', { event: 'workspace_event' }, (msg) => {
          const payload = msg?.payload as WorkspaceEvent | undefined;
          if (payload) appendEvent(payload);
        })
        .subscribe((status) => {
          if (!mountedRef.current) return;
          if (status === 'SUBSCRIBED') {
            setConnection('connected');
            setError(null);
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            setConnection('error');
            setError(`Realtime ${status.toLowerCase()}`);
          } else if (status === 'CLOSED') {
            setConnection('disconnected');
          }
        });

      return;
    }

    // ── Local fallback: SSE EventSource ──────────────────────────────────────
    const params = new URLSearchParams({ autoStart: String(autoStart) });
    const url = `/api/workspaces/${workspaceId}/events?${params}`;
    const es = new EventSource(url);
    esRef.current = es;

    es.onopen = () => {
      if (mountedRef.current) setConnection('connected');
    };

    es.addEventListener('connected', () => {
      if (mountedRef.current) setConnection('connected');
    });

    for (const type of SSE_EVENT_TYPES) {
      es.addEventListener(type, (e: MessageEvent) => {
        if (!mountedRef.current) return;
        try {
          const event: WorkspaceEvent = JSON.parse(e.data);
          if (e.lastEventId) {
            lastEventIdRef.current = e.lastEventId;
            setLastEventId(e.lastEventId);
          }
          appendEvent(event);
        } catch { /* malformed event — skip */ }
      });
    }

    es.onerror = () => {
      if (!mountedRef.current) return;
      setConnection('error');
      setError('Connection lost');
      es.close();
      esRef.current = null;

      if (autoReconnect) {
        reconnectTimer.current = setTimeout(() => {
          if (mountedRef.current) connect();
        }, reconnectDelayMs);
      }
    };
  }, [workspaceId, supabase, autoStart, maxEvents, autoReconnect, reconnectDelayMs, disconnect, appendEvent]);

  useEffect(() => {
    mountedRef.current = true;
    if (workspaceId) connect();
    return () => {
      mountedRef.current = false;
      disconnect();
    };
  }, [workspaceId]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearEvents = useCallback(() => setEvents([]), []);

  return {
    events,
    connectionState,
    transportMode,
    lastEventId,
    error,
    connect,
    disconnect,
    clearEvents,
  };
}
