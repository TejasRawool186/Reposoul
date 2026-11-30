import { NextRequest } from 'next/server';
import { createRequire } from 'module';
import path from 'path';

function getRequire() {
  const distDir = path.resolve(process.cwd(), '..', 'dist');
  return createRequire(path.join(distDir, '__placeholder__.js'));
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const req2 = getRequire();
  const { WorkspaceRegistry }       = req2('./services/workspace-registry') as any;
  const { WorkspaceMonitorService } = req2('./services/workspace-monitor') as any;
  const { globalEventService }      = req2('./services/workspace-events') as any;

  const registry  = new WorkspaceRegistry();
  const workspace = registry.get(id);
  if (!workspace) {
    return new Response(
      JSON.stringify({ error: `Workspace not found: ${id}` }),
      { status: 404, headers: { 'Content-Type': 'application/json' } },
    );
  }

  let monitor = globalEventService.getMonitor(id);
  if (!monitor) {
    monitor = new WorkspaceMonitorService(id, workspace.workspacePath);
    globalEventService.attachMonitor(monitor, id);
  }

  const autoStart = req.nextUrl.searchParams.get('autoStart') !== 'false';
  if (autoStart && !monitor.isWatching) {
    try { await monitor.start(); } catch (err: any) {
      console.warn('[/api/workspaces/[id]/events] Monitor start failed:', err?.message);
    }
  }

  const lastEventId = req.headers.get('Last-Event-ID') ?? undefined;
  const stream = globalEventService.createStream(id, lastEventId);

  return new Response(stream, {
    headers: {
      'Content-Type':      'text/event-stream',
      'Cache-Control':     'no-cache, no-transform',
      'Connection':        'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
