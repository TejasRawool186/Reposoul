import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import path from 'path';

function getRequire() {
  const distDir = path.resolve(process.cwd(), '..', 'dist');
  return createRequire(path.join(distDir, '__placeholder__.js'));
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const req2 = getRequire();
    const { WorkspaceRegistry }         = req2('./services/workspace-registry') as any;
    const { ContributionReportService } = req2('./services/contribution-report') as any;
    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }
    registry.touch(id);
    const reporter = new ContributionReportService(id, workspace.workspacePath);
    const report   = await reporter.generate(workspace.repository);
    return NextResponse.json(report);
  } catch (err: any) {
    console.error('[/api/workspaces/[id]/release GET]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Report generation failed' }, { status: 500 });
  }
}
