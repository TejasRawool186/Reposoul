import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import path from 'path';

function getRequire() {
  const distDir = path.resolve(process.cwd(), '..', 'dist');
  return createRequire(path.join(distDir, '__placeholder__.js'));
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const body   = await req.json();
    const action: string = body?.action;
    if (action !== 'start' && action !== 'stop') {
      return NextResponse.json({ error: 'action must be "start" or "stop"' }, { status: 400 });
    }
    const req2 = getRequire();
    const { WorkspaceRegistry }       = req2('./services/workspace-registry') as any;
    const { WorkspaceMonitorService } = req2('./services/workspace-monitor') as any;
    const { globalEventService }      = req2('./services/workspace-events') as any;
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
  const { id } = await params;
  try {
    const req2 = getRequire();
    const { WorkspaceRegistry }  = req2('./services/workspace-registry') as any;
    const { globalEventService } = req2('./services/workspace-events') as any;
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
