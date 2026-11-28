import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import path from 'path';

function getRequire() {
  const distDir = path.resolve(process.cwd(), '..', 'dist');
  return createRequire(path.join(distDir, '__placeholder__.js'));
}

/**
 * POST /api/workspaces/[id]/monitor
 *
 * Start or stop the filesystem watcher for a workspace.
 *
 * Body: { action: 'start' | 'stop' }
 *
 * Response:
 *   200 — { isWatching: boolean, action: string }
 *   400 — invalid action
 *   404 — workspace not found
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const body = await req.json();
    const action: string = body?.action;

    if (action !== 'start' && action !== 'stop') {
      return NextResponse.json(
        { error: 'action must be "start" or "stop"' },
        { status: 400 },
      );
    }

    const req2 = getRequire();
    const { WorkspaceRegistry }       = req2('./services/workspace-registry') as any;
    const { WorkspaceMonitorService } = req2('./services/workspace-monitor') as any;
    const { globalEventService }      = req2('./services/workspace-events') as any;

    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(params.id);

    if (!workspace) {
      return NextResponse.json(
        { error: `Workspace not found: ${params.id}` },
        { status: 404 },
      );
    }

    let monitor = globalEventService.getMonitor(params.id);

    if (action === 'start') {
      if (!monitor) {
        monitor = new WorkspaceMonitorService(params.id, workspace.workspacePath);
        globalEventService.attachMonitor(monitor, params.id);
      }
      if (!monitor.isWatching) {
        await monitor.start();
      }
    } else {
      if (monitor?.isWatching) {
        await monitor.stop();
      }
    }

    return NextResponse.json({
      action,
      isWatching: monitor?.isWatching ?? false,
      workspaceId: params.id,
    });
  } catch (err: any) {
    console.error('[/api/workspaces/[id]/monitor POST]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to control monitor' },
      { status: 500 },
    );
  }
}

/**
 * GET /api/workspaces/[id]/monitor
 * Check whether the monitor is currently running.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const req2 = getRequire();
    const { WorkspaceRegistry }  = req2('./services/workspace-registry') as any;
    const { globalEventService } = req2('./services/workspace-events') as any;

    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(params.id);
    if (!workspace) {
      return NextResponse.json(
        { error: `Workspace not found: ${params.id}` },
        { status: 404 },
      );
    }

    const monitor    = globalEventService.getMonitor(params.id);
    const isWatching = monitor?.isWatching ?? false;
    const subscribers = globalEventService.subscriberCount(params.id);

    return NextResponse.json({ isWatching, subscribers, workspaceId: params.id });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? 'Failed to get monitor status' },
      { status: 500 },
    );
  }
}
