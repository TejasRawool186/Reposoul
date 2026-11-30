import { NextRequest, NextResponse } from 'next/server';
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
  try {
    const req2 = getRequire();
    const { WorkspaceRegistry }       = req2('./services/workspace-registry') as any;
    const { WorkspaceMonitorService } = req2('./services/workspace-monitor') as any;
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
