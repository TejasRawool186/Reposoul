/**
 * POST /api/agent/events — ingest WorkspaceEvents from an authenticated Local Agent
 *
 * - Authenticates the `Authorization: Bearer rs_dev_...` device credential (401 if revoked).
 * - Enforces workspace ownership (`getWorkspace(profileId, workspaceId)`).
 * - Persists task/validation events to Supabase `tasks` + broadcasts all events
 *   (including file/git changes) to Supabase Realtime channel `workspace:<id>`
 *   (with `globalEventService` fallback in local mode).
 */

import { NextRequest, NextResponse } from 'next/server';
import { authenticateDeviceToken } from '@/lib/agent/store';
import { getWorkspace } from '@/lib/db/workspaces-db';
import { publishTaskEvent, type TaskEventType } from '@/lib/db/tasks-db';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';
import { getDistModule } from '@/lib/reposoul-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TASK_EVENT_TYPES = new Set<string>([
  'task_started',
  'task_progress',
  'task_completed',
  'task_failed',
  'validation_started',
  'validation_completed',
  'validation_failed',
]);

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') ?? '';
    const token      = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';

    const device = await authenticateDeviceToken(token);
    if (!device) {
      return NextResponse.json(
        { error: 'Invalid, expired, or revoked device credential' },
        { status: 401 },
      );
    }

    const body = await req.json().catch(() => null);
    const rawEvents = Array.isArray(body?.events)
      ? body.events
      : body?.event
        ? [body.event]
        : null;

    if (!rawEvents || rawEvents.length === 0) {
      return NextResponse.json({ error: 'event or events array is required' }, { status: 400 });
    }

    let delivered = 0;
    for (const evt of rawEvents) {
      if (!evt || typeof evt !== 'object') continue;
      const workspaceId = String(evt.workspaceId ?? '');
      const type        = String(evt.type ?? '');
      if (!workspaceId || !type) continue;

      // Enforce workspace ownership — agent cannot spoof another user's workspace
      const workspace = await getWorkspace(device.profileId, workspaceId);
      if (!workspace) {
        return NextResponse.json(
          { error: `Workspace not found or access denied: ${workspaceId}` },
          { status: 403 },
        );
      }

      if (TASK_EVENT_TYPES.has(type)) {
        const rawTaskKey = evt.path ?? evt.taskKey ?? evt.taskId;
        await publishTaskEvent({
          profileId:   device.profileId,
          workspaceId,
          type:        type as TaskEventType,
          detail:      String(evt.detail ?? evt.path ?? type),
          taskKey:     typeof rawTaskKey === 'string' ? rawTaskKey : undefined,
        });
        delivered++;
        continue;
      }

      const normalized = {
        id:          String(evt.id ?? crypto.randomUUID()),
        workspaceId,
        type,
        path:        typeof evt.path === 'string' ? evt.path : undefined,
        detail:      typeof evt.detail === 'string' ? evt.detail : undefined,
        timestamp:   typeof evt.timestamp === 'string' ? evt.timestamp : new Date().toISOString(),
      };

      if (isSupabaseConfigured()) {
        const db      = getSupabaseAdmin();
        const channel = db.channel(`workspace:${workspaceId}`);
        await channel.httpSend('workspace_event', normalized);
        await db.removeChannel(channel);
      } else {
        try {
          const { globalEventService } = getDistModule('./services/workspace-events');
          globalEventService.push(normalized);
        } catch { /* non-fatal */ }
      }
      delivered++;
    }

    return NextResponse.json({ accepted: true, delivered });
  } catch (err: any) {
    console.error('[/api/agent/events POST]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to ingest agent events' },
      { status: 500 },
    );
  }
}

