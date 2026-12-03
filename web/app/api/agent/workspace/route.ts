/**
 * GET  /api/agent/workspace — Local Agent polls user workspaces + pending commands
 * POST /api/agent/workspace —
 *   - Dashboard (Clerk auth): queues `clone` | `open_kiro` | `validate` command for a paired agent
 *   - Local Agent (Device Bearer auth): reports command completion & patches workspace metadata
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getProfileId, isSupabaseConfigured } from '@/lib/supabase';
import {
  authenticateDeviceToken,
  completeAgentCommand,
  enqueueAgentCommand,
  pollPendingAgentCommands,
} from '@/lib/agent/store';
import { getWorkspace, listWorkspaces, patchWorkspace } from '@/lib/db/workspaces-db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function extractBearer(req: NextRequest): string {
  const h = req.headers.get('authorization') ?? '';
  return h.toLowerCase().startsWith('bearer ') ? h.slice(7).trim() : '';
}

export async function GET(req: NextRequest) {
  try {
    const device = await authenticateDeviceToken(extractBearer(req));
    if (!device) {
      return NextResponse.json(
        { error: 'Invalid, expired, or revoked device credential' },
        { status: 401 },
      );
    }

    const [workspaces, commands] = await Promise.all([
      listWorkspaces(device.profileId),
      pollPendingAgentCommands(device.profileId, device.agentId),
    ]);

    return NextResponse.json({
      agentId:      device.agentId,
      allowedRoots: device.allowedRoots,
      workspaces,
      commands,
    });
  } catch (err: any) {
    console.error('[/api/agent/workspace GET]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to poll agent workspace state' },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'JSON request body is required' }, { status: 400 });
    }

    const bearer = extractBearer(req);

    // Path 1: Device reporting command completion
    if (bearer.startsWith('rs_dev_')) {
      const device = await authenticateDeviceToken(bearer);
      if (!device) {
        return NextResponse.json(
          { error: 'Invalid, expired, or revoked device credential' },
          { status: 401 },
        );
      }

      const commandId   = String(body.commandId ?? '');
      const workspaceId = String(body.workspaceId ?? '');
      const status      = body.status === 'failed' ? 'failed' : 'completed';
      const result      = (body.result && typeof body.result === 'object' ? body.result : {}) as Record<string, unknown>;

      if (!commandId || !workspaceId) {
        return NextResponse.json({ error: 'commandId and workspaceId are required' }, { status: 400 });
      }

      const ok = await completeAgentCommand({
        profileId: device.profileId,
        agentId:   device.agentId,
        commandId,
        status,
        result,
      });
      if (!ok) {
        return NextResponse.json({ error: 'Command not found' }, { status: 404 });
      }

      // If a clone completed, update workspace metadata in Supabase
      const cloneResult = result.cloneResult as {
        success?: boolean;
        defaultBranch?: string | null;
        headCommit?: string | null;
      } | undefined;
      if (cloneResult?.success) {
        await patchWorkspace(device.profileId, workspaceId, {
          status:        'ready',
          hasClone:      true,
          defaultBranch: cloneResult.defaultBranch ?? null,
          headCommit:    cloneResult.headCommit ?? null,
        }).catch(() => {});
      }

      return NextResponse.json({ acknowledged: true, commandId, status });
    }

    // Path 2: Dashboard user queuing a command to a paired Local Agent
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    let profileId = 'local';
    if (isSupabaseConfigured()) {
      const resolved = await getProfileId(userId);
      if (!resolved) {
        return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
      }
      profileId = resolved;
    }

    const agentId     = String(body.agentId ?? '');
    const workspaceId = String(body.workspaceId ?? '');
    const commandType = String(body.commandType ?? '');
    if (!agentId || !workspaceId || !['clone', 'open_kiro', 'validate'].includes(commandType)) {
      return NextResponse.json(
        { error: 'agentId, workspaceId, and valid commandType (clone | open_kiro | validate) are required' },
        { status: 400 },
      );
    }

    const ws = await getWorkspace(profileId, workspaceId);
    if (!ws) {
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
    }

    const command = await enqueueAgentCommand({
      profileId,
      agentId,
      workspaceId,
      commandType: commandType as 'clone' | 'open_kiro' | 'validate',
      payload: {
        repository:    ws.repository,
        workspacePath: ws.workspace_path,
      },
    });

    return NextResponse.json({ queued: true, command }, { status: 201 });
  } catch (err: any) {
    console.error('[/api/agent/workspace POST]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Agent workspace request failed' },
      { status: 500 },
    );
  }
}

