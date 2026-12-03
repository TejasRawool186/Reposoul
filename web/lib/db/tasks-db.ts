/**
 * REPOSOUL — Cloud Task Events Store & Realtime Broadcaster (Phase 5)
 *
 * Replaces the in-process `globalEventService` EventEmitter for cloud MCP
 * task reporting (`report_task_*`, `report_validation_result`):
 *   - Cloud mode (`isSupabaseConfigured() === true`):
 *       1. Persists durable task event row in Supabase `tasks` table
 *          (scoped by `user_id = profileId` and `workspace_id`).
 *       2. Broadcasts the event over Supabase Realtime channel `workspace:<id>`
 *          via `channel.httpSend()` so connected browsers update immediately.
 *   - Local fallback (`isSupabaseConfigured() === false`):
 *       Pushes to `globalEventService` in-process ring buffer so local SSE works.
 */

import crypto from 'crypto';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';
import { getDistModule } from '@/lib/reposoul-server';

export type TaskEventType =
  | 'task_started'
  | 'task_progress'
  | 'task_completed'
  | 'task_failed'
  | 'validation_started'
  | 'validation_completed'
  | 'validation_failed';

export type TaskStatus = 'running' | 'completed' | 'failed';

export interface CloudWorkspaceEvent {
  id:          string;
  workspaceId: string;
  type:        TaskEventType;
  path?:       string;
  detail:      string;
  status:      TaskStatus;
  metadata?:   Record<string, unknown>;
  timestamp:   string;
}

function statusForType(type: TaskEventType): TaskStatus {
  if (type === 'task_completed' || type === 'validation_completed') return 'completed';
  if (type === 'task_failed'    || type === 'validation_failed')    return 'failed';
  return 'running';
}

function rowToEvent(row: any): CloudWorkspaceEvent {
  return {
    id:          row.id,
    workspaceId: row.workspace_id,
    type:        row.type as TaskEventType,
    path:        row.task_key ?? undefined,
    detail:      row.detail,
    status:      row.status as TaskStatus,
    metadata:    (row.metadata ?? {}) as Record<string, unknown>,
    timestamp:   row.created_at,
  };
}

export async function publishTaskEvent(params: {
  profileId:   string;
  workspaceId: string;
  type:        TaskEventType;
  detail:      string;
  taskKey?:    string;
  metadata?:   Record<string, unknown>;
}): Promise<CloudWorkspaceEvent> {
  const status    = statusForType(params.type);
  const timestamp = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('tasks')
      .insert({
        user_id:      params.profileId,
        workspace_id: params.workspaceId,
        task_key:     params.taskKey ?? null,
        type:         params.type,
        status,
        detail:       params.detail,
        metadata:     params.metadata ?? {},
        created_at:   timestamp,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(`Failed to persist task event: ${error?.message ?? 'unknown error'}`);
    }

    const event = rowToEvent(data);

    // Broadcast to Supabase Realtime channel `workspace:<id>` via REST (serverless-safe)
    try {
      const channel = db.channel(`workspace:${params.workspaceId}`);
      await channel.httpSend('workspace_event', event);
      await db.removeChannel(channel);
    } catch {
      // Broadcast failure must not fail durable task persistence
    }

    return event;
  }

  // Local single-user fallback: push to in-process EventEmitter for SSE
  const event: CloudWorkspaceEvent = {
    id:          crypto.randomUUID(),
    workspaceId: params.workspaceId,
    type:        params.type,
    path:        params.taskKey,
    detail:      params.detail,
    status,
    metadata:    params.metadata ?? {},
    timestamp,
  };

  try {
    const { globalEventService } = getDistModule('./services/workspace-events');
    globalEventService.push({
      id:          event.id,
      workspaceId: event.workspaceId,
      type:        event.type,
      path:        event.path,
      detail:      event.detail,
      timestamp:   event.timestamp,
    });
  } catch {
    // Non-fatal in isolated tests
  }

  return event;
}

export async function listWorkspaceTasks(
  profileId: string,
  workspaceId: string,
  limit = 100,
): Promise<CloudWorkspaceEvent[]> {
  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('tasks')
      .select('*')
      .eq('user_id', profileId)
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: true })
      .limit(Math.max(1, Math.min(200, limit)));

    if (error) {
      throw new Error(`Failed to load workspace tasks: ${error.message}`);
    }
    return (data ?? []).map(rowToEvent);
  }

  try {
    const { globalEventService } = getDistModule('./services/workspace-events');
    const buffered = globalEventService.getBufferedEvents(workspaceId) ?? [];
    return buffered.slice(-limit).map((e: any) => ({
      id:          e.id,
      workspaceId: e.workspaceId,
      type:        e.type,
      path:        e.path,
      detail:      e.detail ?? '',
      status:      statusForType(e.type),
      timestamp:   e.timestamp,
    }));
  } catch {
    return [];
  }
}

