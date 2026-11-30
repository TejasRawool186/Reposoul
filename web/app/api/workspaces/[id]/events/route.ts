import { NextRequest } from 'next/server';
import { getDistModule } from '@/lib/reposoul-server';
import { isVercelServerless, localAgentUnavailableResponse } from '@/lib/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Live workspace SSE event stream');
  }
  const { id } = await params;
  const { WorkspaceRegistry }       = getDistModule('./services/workspace-registry');
  const { WorkspaceMonitorService } = getDistModule('./services/workspace-monitor');
  const { globalEventService }      = getDistModule('./services/workspace-events');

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
