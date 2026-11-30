import { NextRequest, NextResponse } from 'next/server';
import { getDistModule } from '@/lib/reposoul-server';
import { isVercelServerless, localAgentUnavailableResponse } from '@/lib/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local contribution diff report');
  }
  const { id } = await params;
  try {
    const { WorkspaceRegistry }         = getDistModule('./services/workspace-registry');
    const { ContributionReportService } = getDistModule('./services/contribution-report');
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
