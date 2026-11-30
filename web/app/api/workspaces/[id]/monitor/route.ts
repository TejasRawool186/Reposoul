import { NextRequest, NextResponse } from 'next/server';
import { getDistModule } from '@/lib/reposoul-server';
import { isVercelServerless, localAgentUnavailableResponse } from '@/lib/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local file watcher control');
  }
  const { id } = await params;
  try {
    const body   = await req.json();
    const action: string = body?.action;
    if (action !== 'start' && action !== 'stop') {
      return NextResponse.json({ error: 'action must be "start" or "stop"' }, { status: 400 });
    }
    const { WorkspaceRegistry }       = getDistModule('./services/workspace-registry');
    const { WorkspaceMonitorService } = getDistModule('./services/workspace-monitor');
    const { globalEventService }      = getDistModule('./services/workspace-events');
    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }
    let monitor = globalEventService.getMonitor(id);
    if (action === 'start') {
      if (!monitor) {
        monitor = new WorkspaceMonitorService(id, workspace.workspacePath);
        globalEventService.attachMonitor(monitor, id);
      }
      if (!monitor.isWatching) await monitor.start();
    } else {
      if (monitor?.isWatching) await monitor.stop();
    }
    return NextResponse.json({ action, isWatching: monitor?.isWatching ?? false, workspaceId: id });
  } catch (err: any) {
    console.error('[/api/workspaces/[id]/monitor POST]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Failed to control monitor' }, { status: 500 });
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local file watcher status');
  }
  const { id } = await params;
  try {
    const { WorkspaceRegistry }  = getDistModule('./services/workspace-registry');
    const { globalEventService } = getDistModule('./services/workspace-events');
    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }
    const monitor     = globalEventService.getMonitor(id);
    const isWatching  = monitor?.isWatching ?? false;
    const subscribers = globalEventService.subscriberCount(id);
    return NextResponse.json({ isWatching, subscribers, workspaceId: id });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed to get monitor status' }, { status: 500 });
  }
}
