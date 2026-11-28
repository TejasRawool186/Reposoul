import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import path from 'path';

function getRequire() {
  const distDir = path.resolve(process.cwd(), '..', 'dist');
  return createRequire(path.join(distDir, '__placeholder__.js'));
}

/**
 * GET /api/workspaces/[id]/release
 *
 * Generate a contribution report for a workspace: changed files, diff statistics,
 * and a draft PR title + body.
 *
 * Response: ContributionReport
 *   200 — report (changedFiles may be empty if nothing is uncommitted)
 *   404 — workspace id not found
 *   500 — unexpected error
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const req2 = getRequire();
    const { WorkspaceRegistry }        = req2('./services/workspace-registry') as any;
    const { ContributionReportService } = req2('./services/contribution-report') as any;

    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(params.id);

    if (!workspace) {
      return NextResponse.json(
        { error: `Workspace not found: ${params.id}` },
        { status: 404 },
      );
    }

    registry.touch(params.id);

    const reporter = new ContributionReportService(params.id, workspace.workspacePath);
    const report   = await reporter.generate(workspace.repository);

    return NextResponse.json(report);
  } catch (err: any) {
    console.error('[/api/workspaces/[id]/release GET]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Report generation failed' },
      { status: 500 },
    );
  }
}
