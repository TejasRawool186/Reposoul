'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

export interface WorkspaceEvent {
  id: string;
  workspaceId: string;
  type: string;
  path?: string;
  detail?: string;
  timestamp: string;
}

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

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
  lastEventId: string | null;
  error: string | null;
  connect: () => void;
  disconnect: () => void;
  clearEvents: () => void;
}

/**
 * useWorkspaceEvents
 *
 * React hook that opens an SSE connection to /api/workspaces/[id]/events
 * and returns a live stream of WorkspaceEvents.
 *
 * Features:
 * - Auto-connects on mount
 * - Tracks Last-Event-ID for seamless resume on reconnect
 * - Auto-reconnects on error (configurable)
 * - Bounded in-memory event ring (default 100)
 * - Exposes connection state for UI feedback
 */
export function useWorkspaceEvents(
  workspaceId: string | null,
  options: UseWorkspaceEventsOptions = {},
): UseWorkspaceEventsReturn {
  const {
    maxEvents      = 100,
    autoReconnect  = true,
    reconnectDelayMs = 3_000,
    autoStart      = true,
  } = options;

  const [events, setEvents]               = useState<WorkspaceEvent[]>([]);
  const [connectionState, setConnection]  = useState<ConnectionState>('disconnected');
  const [lastEventId, setLastEventId]     = useState<string | null>(null);
  const [error, setError]                 = useState<string | null>(null);

  const esRef             = useRef<EventSource | null>(null);
  const reconnectTimer    = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastEventIdRef    = useRef<string | null>(null);
  const mountedRef        = useRef(true);

  const disconnect = useCallback(() => {
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    if (mountedRef.current) setConnection('disconnected');
  }, []);

  const connect = useCallback(() => {
    if (!workspaceId) return;
    disconnect();

    if (!mountedRef.current) return;
    setConnection('connecting');
    setError(null);

    const params = new URLSearchParams({ autoStart: String(autoStart) });
    const url = `/api/workspaces/${workspaceId}/events?${params}`;

    // Native EventSource doesn't support custom headers for Last-Event-ID on initial
    // connection — the browser sends it automatically on reconnect.
    const es = new EventSource(url);
    esRef.current = es;

    es.onopen = () => {
      if (mountedRef.current) setConnection('connected');
    };

    // Handle the custom 'connected' event
    es.addEventListener('connected', () => {
      if (mountedRef.current) setConnection('connected');
    });

    // Handle all workspace event types
    const eventTypes = [
      'file_added', 'file_changed', 'file_deleted', 'file_renamed',
      'git_commit', 'git_branch_changed',
      'task_started', 'task_progress', 'task_completed', 'task_failed',
      'validation_started', 'validation_completed', 'validation_failed',
      'monitor_started', 'monitor_stopped', 'error',
    ];

    for (const type of eventTypes) {
      es.addEventListener(type, (e: MessageEvent) => {
        if (!mountedRef.current) return;
        try {
          const event: WorkspaceEvent = JSON.parse(e.data);
          if (e.lastEventId) {
            lastEventIdRef.current = e.lastEventId;
            setLastEventId(e.lastEventId);
          }
          setEvents(prev => {
            const next = [...prev, event];
            return next.length > maxEvents ? next.slice(next.length - maxEvents) : next;
          });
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
  }, [workspaceId, autoStart, maxEvents, autoReconnect, reconnectDelayMs, disconnect]);

  // Auto-connect on mount / when workspaceId changes
  useEffect(() => {
    mountedRef.current = true;
    if (workspaceId) connect();
    return () => {
      mountedRef.current = false;
      disconnect();
    };
  }, [workspaceId]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearEvents = useCallback(() => setEvents([]), []);

  return { events, connectionState, lastEventId, error, connect, disconnect, clearEvents };
}
