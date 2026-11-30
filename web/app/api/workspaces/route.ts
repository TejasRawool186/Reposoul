import { NextRequest, NextResponse } from 'next/server';
import { getDistModule } from '@/lib/reposoul-server';
import { isVercelServerless, localAgentUnavailableResponse } from '@/lib/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local workspace registry');
  }
  try {
    const { WorkspaceRegistry } = getDistModule('./services/workspace-registry');
    const registry = new WorkspaceRegistry();
    registry.reconcile();

    const { searchParams } = new URL(req.url);
    const repoFilter = searchParams.get('repository');

    let workspaces = registry.list();
    if (repoFilter) {
      const norm = repoFilter.toLowerCase();
      workspaces = workspaces.filter(
        (w: any) => w.repository.toLowerCase() === norm,
      );
    }

    return NextResponse.json({ workspaces, total: workspaces.length });
  } catch (err: any) {
    console.error('[/api/workspaces GET]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Failed to list workspaces' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local workspace registration');
  }
  try {
    const body = await req.json();
    const { repository, workspacePath } = body;

    if (!repository || typeof repository !== 'string') {
      return NextResponse.json({ error: 'repository is required' }, { status: 400 });
    }
    if (!workspacePath || typeof workspacePath !== 'string') {
      return NextResponse.json({ error: 'workspacePath is required' }, { status: 400 });
    }

    const { WorkspaceRegistry } = getDistModule('./services/workspace-registry');
    const registry = new WorkspaceRegistry();

    const entry = registry.register({
      repository,
      workspacePath,
      hasClone: body.hasClone ?? false,
      hasBlueprint: body.hasBlueprint ?? false,
      defaultBranch: body.defaultBranch ?? null,
      headCommit: body.headCommit ?? null,
      tags: body.tags ?? [],
      statusNote: body.statusNote ?? null,
    });

    return NextResponse.json({ workspace: entry }, { status: 201 });
  } catch (err: any) {
    console.error('[/api/workspaces POST]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Failed to register workspace' }, { status: 500 });
  }
}
