import { NextRequest, NextResponse } from 'next/server';
import { getDistModule } from '@/lib/reposoul-server';
import { isVercelServerless, localAgentUnavailableResponse } from '@/lib/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local workspace git diff');
  }
  const { id } = await params;
  try {
    const { WorkspaceRegistry }       = getDistModule('./services/workspace-registry');
    const { WorkspaceMonitorService } = getDistModule('./services/workspace-monitor');
    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }
    registry.touch(id);
    const monitor = new WorkspaceMonitorService(id, workspace.workspacePath);
    const diff = await monitor.getDiff();
    const { searchParams } = new URL(req.url);
    const fileFilter = searchParams.get('path');
    if (fileFilter) {
      diff.entries = diff.entries.filter((e: any) => e.path === fileFilter);
      diff.totalChanges = diff.entries.length;
    }
    return NextResponse.json(diff);
  } catch (err: any) {
    console.error('[/api/workspaces/[id]/diff GET]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Failed to get workspace diff' }, { status: 500 });
  }
}
